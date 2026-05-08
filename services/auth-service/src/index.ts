import express from 'express';
import jwt from 'jsonwebtoken';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'aegis-super-secret-key';

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  // Mock authentication logic
  if (username === 'admin' && password === 'AegisSecure!2026') {
    const token = jwt.sign({
      sub: 'admin-123',
      role: 'ADMIN',
      clearance_level: 'TOP_SECRET'
    }, JWT_SECRET, { expiresIn: '1h' });

    res.json({ token, role: 'ADMIN' });
  } else if (username === 'analyst' && password === 'AegisSecure!2026') {
    const token = jwt.sign({
      sub: 'analyst-456',
      role: 'ANALYST',
      clearance_level: 'SECRET'
    }, JWT_SECRET, { expiresIn: '1h' });

    res.json({ token, role: 'ANALYST' });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

const PORT = process.env.PORT || 4001;
app.listen(PORT, () => {
  console.log(`Auth Service running on port ${PORT}`);
});
