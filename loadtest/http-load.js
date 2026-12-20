import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE || 'http://localhost:5000';
const VUS = Number(__ENV.VUS || 50);

export const options = {
  stages: [
    { duration: '30s', target: VUS },
    { duration: __ENV.HOLD || '60s', target: VUS },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

export function setup() {
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ email: __ENV.EMAIL, password: __ENV.PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'login ok': (r) => r.status === 200 });
  return { token: res.json('token') };
}

export default function (data) {
  const params = {
    headers: {
      Authorization: `Bearer ${data.token}`,
      'Content-Type': 'application/json',
    },
  };

  const a = http.get(`${BASE}/api/emergency/my-requests`, params);
  check(a, { 'my-requests 200': (r) => r.status === 200 });

  const b = http.get(`${BASE}/api/emergency/available-drivers`, params);
  check(b, { 'available-drivers 200': (r) => r.status === 200 });

  sleep(1);
}
