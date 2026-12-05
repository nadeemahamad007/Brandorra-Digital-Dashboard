const API_URL = 'http://localhost:4000';

const email = process.env.BRANDORRA_TEST_EMAIL;
const password = process.env.BRANDORRA_TEST_PASSWORD;

if (!email || !password) {
  console.error('Login credentials are missing.');
  process.exit(1);
}

try {
  const login = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const loginData = await login.json();

  if (!login.ok || !loginData.token) {
    console.error('Login failed:', loginData.error || login.status);
    process.exitCode = 1;
  } else {
    const response = await fetch(
      `${API_URL}/api/candidates/999999`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${loginData.token}`,
        },
      }
    );

    console.log('Archive endpoint HTTP status:', response.status);
    console.log('Response:', await response.json());
    console.log('Expected for authorised owner/HR: 404');
  }
} catch (error) {
  console.error('Test failed:', error.message);
}
