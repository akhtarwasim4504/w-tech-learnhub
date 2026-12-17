const crypto = require('node:crypto');
const path = require('node:path');
// mysql-db.js loads dotenv from the current working directory.
process.chdir(path.resolve(__dirname, '../my-website-backend'));
const db = require('../my-website-backend/mysql-db');
const base = process.env.WTECH_TEST_URL || 'http://127.0.0.1:3000';
const email = `qa_${crypto.randomBytes(6).toString('hex')}@example.test`;
const password = `Qa-${crypto.randomBytes(12).toString('hex')}`;

async function request(route, body, cookie, method = (body ? 'POST' : 'GET')) {
  return fetch(`${base}${route}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

(async () => {
  try {
    const profile = { name: 'Temporary QA Account', email, password, qualification: 'Testing', course: 'HTML', phone: '0000000000', gender: 'Other', date_of_birth: '2000-01-01' };
    let response = await request('/api/register', profile);
    if (response.status !== 201) throw new Error(`register returned ${response.status}`);

    response = await request('/api/register', profile);
    if (response.status !== 409) throw new Error(`duplicate registration returned ${response.status}`);

    response = await request('/api/register', { ...profile, email: `bad_${email}`, name: 'Q', date_of_birth: '2026-02-31' });
    if (response.status !== 400) throw new Error(`invalid registration returned ${response.status}`);

    response = await request('/api/login', { email, password });
    if (response.status !== 400) throw new Error(`login without qualification returned ${response.status}`);

    response = await request('/api/login', { email, password, qualification: 'Different qualification' });
    if (response.status !== 401) throw new Error(`login with wrong qualification returned ${response.status}`);

    response = await request('/api/login', { email, password, qualification: profile.qualification });
    if (response.status !== 200) throw new Error(`login returned ${response.status}`);
    const setCookie = response.headers.get('set-cookie') || '';
    if (!/HttpOnly/i.test(setCookie) || !/SameSite=Lax/i.test(setCookie)) throw new Error('session cookie flags are missing');
    const cookie = setCookie.split(';')[0];

    const samplePhoto = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=';
    response = await request('/api/profile/photo', { photo: samplePhoto }, cookie, 'PUT');
    if (response.status !== 200) throw new Error(`profile photo upload returned ${response.status}`);

    response = await request('/api/me', null, cookie);
    const current = await response.json();
    if (response.status !== 200 || current.user?.email !== email || current.user?.profile_photo !== samplePhoto) throw new Error('session refresh or profile photo persistence failed');

    response = await request('/api/profile/photo', { photo: samplePhoto }, null, 'PUT');
    if (response.status !== 401) throw new Error('profile photo upload worked without login');

    response = await request('/api/logout', {}, cookie);
    if (response.status !== 200) throw new Error(`logout returned ${response.status}`);
    response = await request('/api/me', null, cookie);
    if (response.status !== 401) throw new Error('session remained valid after logout');

    console.log('PASS: register, duplicate/invalid rejection, bcrypt login, photo upload and DB persistence, HttpOnly session refresh and logout.');
  } catch (error) {
    console.error('FAIL:', error.message);
    process.exitCode = 1;
  } finally {
    try {
      const [users] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
      if (users[0]) {
        await db.execute('DELETE FROM sessions WHERE user_id = ?', [users[0].id]);
        await db.execute('DELETE FROM users WHERE id = ?', [users[0].id]);
      }
    } catch (error) {
      console.error('Cleanup failed:', error.message);
      process.exitCode = 1;
    } finally {
      try {
        await db.end();
      } catch (error) {
        console.error('MySQL pool close failed:', error.message);
        process.exitCode = 1;
      }
    }
  }
})();
