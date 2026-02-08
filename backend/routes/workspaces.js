const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// Get all workspaces for current user
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT w.*, 
              (SELECT COUNT(*) FROM workspace_members WHERE workspace_id = w.id) as member_count,
              (SELECT COUNT(*) FROM tasks WHERE workspace_id = w.id) as task_count,
              wm.role as user_role
       FROM workspaces w
       JOIN workspace_members wm ON w.id = wm.workspace_id
       WHERE wm.user_id = $1
       ORDER BY w.updated_at DESC`,
      [req.user.userId]
    );

    res.json({ workspaces: result.rows });
  } catch (error) {
    console.error('Error fetching workspaces:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new workspace
router.post('/',
  [
    body('name').isLength({ min: 1, max: 255 }).trim(),
    body('description').optional().trim(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, description } = req.body;
      const client = await db.pool.connect();

      try {
        await client.query('BEGIN');

        // Create workspace
        const workspaceResult = await client.query(
          `INSERT INTO workspaces (name, description, owner_id)
           VALUES ($1, $2, $3)
           RETURNING *`,
          [name, description || null, req.user.userId]
        );

        const workspace = workspaceResult.rows[0];

        // Add creator as admin member
        await client.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role)
           VALUES ($1, $2, 'admin')`,
          [workspace.id, req.user.userId]
        );

        await client.query('COMMIT');

        res.status(201).json({
          message: 'Workspace created successfully',
          workspace,
        });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('Error creating workspace:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Get workspace by ID
router.get('/:id', async (req, res) => {
  try {
    const workspaceId = req.params.id;

    // Check if user is member of workspace
    const memberCheck = await db.query(
      'SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
      [workspaceId, req.user.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await db.query(
      'SELECT * FROM workspaces WHERE id = $1',
      [workspaceId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Workspace not found' });
    }

    res.json({ workspace: result.rows[0] });
  } catch (error) {
    console.error('Error fetching workspace:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get workspace members
router.get('/:id/members', async (req, res) => {
  try {
    const workspaceId = req.params.id;

    // Check if user is member
    const memberCheck = await db.query(
      'SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
      [workspaceId, req.user.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await db.query(
      `SELECT u.id, u.email, u.username, u.full_name, u.avatar_url, 
              wm.role, wm.joined_at
       FROM workspace_members wm
       JOIN users u ON wm.user_id = u.id
       WHERE wm.workspace_id = $1
       ORDER BY wm.joined_at ASC`,
      [workspaceId]
    );

    res.json({ members: result.rows });
  } catch (error) {
    console.error('Error fetching members:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Invite user to workspace
router.post('/:id/invite',
  [body('email').isEmail()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const workspaceId = req.params.id;
      const { email } = req.body;

      // Check if requester is admin
      const adminCheck = await db.query(
        'SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
        [workspaceId, req.user.userId]
      );

      if (adminCheck.rows.length === 0 || adminCheck.rows[0].role !== 'admin') {
        return res.status(403).json({ error: 'Only admins can invite members' });
      }

      // Find user by email
      const userResult = await db.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const userId = userResult.rows[0].id;

      // Check if already member
      const existingMember = await db.query(
        'SELECT id FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
        [workspaceId, userId]
      );

      if (existingMember.rows.length > 0) {
        return res.status(400).json({ error: 'User is already a member' });
      }

      // Add member
      await db.query(
        'INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, $3)',
        [workspaceId, userId, 'member']
      );

      res.json({ message: 'User invited successfully' });
    } catch (error) {
      console.error('Error inviting user:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
