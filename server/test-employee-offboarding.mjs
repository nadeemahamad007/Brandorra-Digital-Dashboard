
const API_URL = 'http://localhost:4000';

const email = process.env.BRANDORRA_TEST_EMAIL;
const password = process.env.BRANDORRA_TEST_PASSWORD;

if (!email || !password) {
  console.error('Login credentials are missing.');
  process.exit(1);
}

try {
  const loginResponse = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const loginData = await loginResponse.json();

  if (!loginResponse.ok || !loginData.token) {
    console.error('Login failed:', loginData.error || loginResponse.status);
    process.exitCode = 1;
  } else {
    const response = await fetch(
      `${API_URL}/api/employees/999999/offboard`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${loginData.token}`,
        },
        body: JSON.stringify({
          employment_status: 'resigned',
          reason: 'Authorization test',
        }),
      }
    );

    console.log('HTTP Status:', response.status);
    console.log('API Response:', await response.json());
  }
} catch (error) {
  console.error('Test failed:', error.message);
}
