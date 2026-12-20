// Tests ONE endpoint, to find out where the slowness comes from.
//
// No database (your server's home route):
//   k6 run -e TARGET=/ endpoint-test.js
// One database endpoint:
//   k6 run -e TARGET=/api/emergency/available-drivers -e EMAIL=you@mail.com -e PASSWORD=pass endpoint-test.js
//   k6 run -e TARGET=/api/emergency/my-requests -e EMAIL=you@mail.com -e PASSWORD=pass endpoint-test.js
// Change users with -e VUS=100
 
import http from 'k6/http';
import { check } from 'k6';
 
const BASE = __ENV.BASE || 'http://localhost:5000';
const TARGET = __ENV.TARGET || '/';
const VUS = Number(__ENV.VUS || 100);
 
export const options = {
  stages: [
    { duration: '10s', target: VUS },
    { duration: '30s', target: VUS },
    { duration: '5s', target: 0 },
  ],
};
 
export function setup() {
  if (!__ENV.EMAIL) return { token: null };
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ email: __ENV.EMAIL, password: __ENV.PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'login ok': (r) => r.status === 200 });
  return { token: res.json('token') };
}
 
export default function (data) {
  const headers = { 'Content-Type': 'application/json' };
  if (data.token) headers.Authorization = `Bearer ${data.token}`;
  const r = http.get(`${BASE}${TARGET}`, { headers });
  check(r, { 'status 200': (x) => x.status === 200 });
  // no sleep: sends requests as fast as the server answers
}