// Socket.io load test for the Smart Emergency System
// Odd VUs act as ambulance drivers, even VUs act as patients tracking one driver.
//
// Run:  k6 run -e VUS=200 socket-load.js
// Other options: -e BASE=ws://localhost:5000  -e HOLD=60s

import ws from 'k6/ws';
import { check } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const BASE = __ENV.BASE || 'ws://localhost:5000';
const VUS = Number(__ENV.VUS || 100);
const HOLD = __ENV.HOLD || '60s';
const URL = `${BASE}/socket.io/?EIO=4&transport=websocket`;

const locLatency = new Trend('driver_loc_latency', true); // ms, driver -> patient
const relevantMsgs = new Counter('relevant_msgs');        // updates for my own driver
const foreignMsgs = new Counter('foreign_msgs');          // updates for other drivers (should be 0 after the fix)
const connectFail = new Counter('socket_connect_fail');

export const options = {
  scenarios: {
    sockets: {
      executor: 'ramping-vus',
      stages: [
        { duration: '30s', target: VUS },
        { duration: HOLD, target: VUS },
        { duration: '10s', target: 0 },
      ],
      gracefulRampDown: '20s',
    },
  },
  thresholds: {
    driver_loc_latency: ['p(95)<500'],
    socket_connect_fail: ['count<1'],
    foreign_msgs: ['count<1'],
  },
};

export default function () {
  const isDriver = __VU % 2 === 1;
  const pairId = Math.ceil(__VU / 2);
  const driverId = `load-driver-${pairId}`;

  const res = ws.connect(URL, {}, function (socket) {
    let gotReplay = false; // first update after track-driver is the server's cached position
    socket.on('message', function (msg) {
      if (msg === '2') {            // engine.io ping -> pong
        socket.send('3');
      } else if (msg.startsWith('0')) {   // engine.io open -> connect to default namespace
        socket.send('40');
      } else if (msg.startsWith('40')) {  // namespace connected
        if (isDriver) {
          socket.send(`42["driver-online","${driverId}"]`);
          const send = () => {
            const lat = 20.9 + Math.random() * 0.01;
            const lng = 77.7 + Math.random() * 0.01;
            socket.send(
              `42["driver-location-update",${JSON.stringify({ driverId, latitude: lat, longitude: lng })}]`
            );
          };
          send();
          socket.setInterval(send, 5000); // same rate as the real driver app
        } else {
          socket.send(`42["track-driver","${driverId}"]`);
        }
      } else if (msg.startsWith('42')) {  // an event
        try {
          const [name, data] = JSON.parse(msg.slice(2));
          if (name === 'driver-location-update' && !isDriver) {
            if (data.driverId === driverId) {
              relevantMsgs.add(1);
              if (!gotReplay) {
                gotReplay = true; // cached last position, can be old: not a delivery delay
              } else {
                locLatency.add(Date.now() - new Date(data.updatedAt).getTime());
              }
            } else {
              foreignMsgs.add(1);
            }
          }
        } catch (e) { /* ignore malformed frames */ }
      }
    });

    socket.on('error', () => connectFail.add(1));
    socket.setTimeout(() => socket.close(), 45000); // each VU session lasts 45s, then reconnects
  });

  check(res, { 'ws upgrade 101': (r) => r && r.status === 101 });
  if (!res || res.status !== 101) connectFail.add(1);
}
