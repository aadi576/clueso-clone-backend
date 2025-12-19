// ==========================================
// BACKEND API - server.js
// Node.js + Express + PostgreSQL
// ==========================================

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const upload = multer({ dest: 'uploads/' });

// Database connection
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Middleware
app.use(cors());
app.use(express.json());

// Authentication middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) throw new Error('No token provided');
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// ==========================================
// AUTH ROUTES
// ==========================================

// Sign up
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    // Check if user exists
    const existing = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user
    const result = await pool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, hashedPassword]
    );
    
    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
    
    res.json({ user, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sign in
app.post('/api/auth/signin', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password);
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
    
    res.json({
      user: { id: user.id, name: user.name, email: user.email },
      token
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// PROJECT ROUTES
// ==========================================

// Get all projects
app.get('/api/projects', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM projects WHERE user_id = $1 ORDER BY created_at DESC',
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single project
app.get('/api/projects/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM projects WHERE id = $1 AND user_id = $2',
      [req.params.id, req.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create project
app.post('/api/projects', authenticate, async (req, res) => {
  try {
    const { title, type, content } = req.body;
    
    const result = await pool.query(
      'INSERT INTO projects (user_id, title, type, content, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.userId, title, type, JSON.stringify(content), 'draft']
    );
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update project
app.put('/api/projects/:id', authenticate, async (req, res) => {
  try {
    const { title, content, status } = req.body;
    
    const result = await pool.query(
      'UPDATE projects SET title = $1, content = $2, status = $3, updated_at = NOW() WHERE id = $4 AND user_id = $5 RETURNING *',
      [title, JSON.stringify(content), status, req.params.id, req.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete project
app.delete('/api/projects/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM projects WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// VIDEO UPLOAD & PROCESSING
// ==========================================

app.post('/api/upload/video', authenticate, upload.single('video'), async (req, res) => {
  try {
    const { title } = req.body;
    const videoPath = req.file.path;
    
    // Here you would:
    // 1. Upload to S3/cloud storage
    // 2. Queue for video processing
    // 3. Extract frames for screenshots
    // 4. Generate thumbnail
    
    // Mock response
    res.json({
      videoId: 'video_' + Date.now(),
      status: 'processing',
      message: 'Video uploaded and queued for processing'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// AI PROCESSING ROUTES
// ==========================================

// Generate AI transcript enhancement
app.post('/api/ai/enhance-transcript', authenticate, async (req, res) => {
  try {
    const { transcript } = req.body;
    
    // Call Claude/OpenAI API
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: `Enhance this transcript for a tutorial video. Fix grammar, improve flow, and make it professional:\n\n${transcript}`
        }]
      })
    });
    
    const data = await response.json();
    const enhancedTranscript = data.content[0].text;
    
    res.json({ enhancedTranscript });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generate step-by-step documentation
app.post('/api/ai/generate-steps', authenticate, async (req, res) => {
  try {
    const { transcript, screenshots } = req.body;
    
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: `Based on this transcript, create a step-by-step guide. Each step should be clear and actionable:\n\n${transcript}\n\nReturn as JSON array of steps.`
        }]
      })
    });
    
    const data = await response.json();
    const steps = JSON.parse(data.content[0].text);
    
    res.json({ steps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generate AI voiceover
app.post('/api/ai/generate-voiceover', authenticate, async (req, res) => {
  try {
    const { text, voice } = req.body;
    
    // Use ElevenLabs or similar TTS API
    // This is a placeholder
    res.json({
      audioUrl: 'https://example.com/audio.mp3',
      duration: 120
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ANALYTICS
// ==========================================

app.get('/api/analytics/stats', authenticate, async (req, res) => {
  try {
    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total_projects,
        COUNT(*) FILTER (WHERE type = 'video') as video_count,
        COUNT(*) FILTER (WHERE type = 'article') as article_count,
        COUNT(*) FILTER (WHERE status = 'published') as published_count
      FROM projects
      WHERE user_id = $1
    `, [req.userId]);
    
    res.json(stats.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// DATABASE SCHEMA
// ==========================================

/*
-- users table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- projects table
CREATE TABLE projects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL, -- 'video' or 'article'
  status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'processing', 'published'
  content JSONB, -- stores steps, transcript, etc.
  video_url TEXT,
  thumbnail_url TEXT,
  duration INTEGER, -- in seconds
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_projects_created_at ON projects(created_at DESC);
*/

// ==========================================
// START SERVER
// ==========================================

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});