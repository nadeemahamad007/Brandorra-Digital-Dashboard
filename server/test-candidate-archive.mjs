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

  const data = await login.json();

  if (!login.ok || !data.token) {
    throw new Error(data.error || 'Login failed');
  }

  const response = await fetch(`${API_URL}/api/candidates/2`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${data.token}` },
  });

  console.log('HTTP Status:', response.status);
  console.log('Response:', await response.json());
} catch (error) {
  console.error('Test failed:', error.message);
  process.exitCode = 1;
}
