const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

// Get all tasks for a workspace
router.get('/workspace/:workspaceId', async (req, res) => {
  try {
    const { workspaceId } = req.params;

    // Verify user is member of workspace
    const memberCheck = await db.query(
      'SELECT id FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
      [workspaceId, req.user.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await db.query(
      `SELECT t.*, 
              u.username as assignee_username,
              u.full_name as assignee_name,
              creator.username as created_by_username,
              (SELECT COUNT(*) FROM comments WHERE task_id = t.id) as comment_count
       FROM tasks t
       LEFT JOIN users u ON t.assignee_id = u.id
       LEFT JOIN users creator ON t.created_by = creator.id
       WHERE t.workspace_id = $1
       ORDER BY t.created_at DESC`,
      [workspaceId]
    );

    res.json({ tasks: result.rows });
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new task
router.post('/',
  [
    body('workspaceId').isInt(),
    body('title').isLength({ min: 1, max: 500 }).trim(),
    body('description').optional().trim(),
    body('status').optional().isIn(['todo', 'in_progress', 'review', 'done']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('assigneeId').optional().isInt(),
    body('dueDate').optional().isISO8601(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { workspaceId, title, description, status, priority, assigneeId, dueDate } = req.body;

      // Verify user is member of workspace
      const memberCheck = await db.query(
        'SELECT id FROM workspace_members WHERE workspace_id = $1 AND user_id = $2',
        [workspaceId, req.user.userId]
      );

      if (memberCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const result = await db.query(
        `INSERT INTO tasks (workspace_id, title, description, status, priority, assignee_id, created_by, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          workspaceId,
          title,
          description || null,
          status || 'todo',
          priority || 'medium',
          assigneeId || null,
          req.user.userId,
          dueDate || null
        ]
      );

      const task = result.rows[0];

      // Log activity
      await db.query(
        `INSERT INTO activity_log (workspace_id, task_id, user_id, action, details)
         VALUES ($1, $2, $3, 'task_created', $4)`,
        [workspaceId, task.id, req.user.userId, JSON.stringify({ title: task.title })]
      );

      res.status(201).json({ message: 'Task created successfully', task });
    } catch (error) {
      console.error('Error creating task:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Update task
router.put('/:id',
  [
    body('title').optional().isLength({ min: 1, max: 500 }).trim(),
    body('description').optional().trim(),
    body('status').optional().isIn(['todo', 'in_progress', 'review', 'done']),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('assigneeId').optional(),
    body('dueDate').optional(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const taskId = req.params.id;
      const updates = req.body;

      // Get task and verify access
      const taskResult = await db.query(
        `SELECT t.*, wm.user_id 
         FROM tasks t
         JOIN workspace_members wm ON t.workspace_id = wm.workspace_id
         WHERE t.id = $1 AND wm.user_id = $2`,
        [taskId, req.user.userId]
      );

      if (taskResult.rows.length === 0) {
        return res.status(404).json({ error: 'Task not found or access denied' });
      }

      const task = taskResult.rows[0];

      // Build update query dynamically
      const updateFields = [];
      const values = [];
      let paramCount = 1;

      if (updates.title !== undefined) {
        updateFields.push(`title = $${paramCount++}`);
        values.push(updates.title);
      }
      if (updates.description !== undefined) {
        updateFields.push(`description = $${paramCount++}`);
        values.push(updates.description);
      }
      if (updates.status !== undefined) {
        updateFields.push(`status = $${paramCount++}`);
        values.push(updates.status);
        
        // If status is done, set completed_at
        if (updates.status === 'done') {
          updateFields.push(`completed_at = CURRENT_TIMESTAMP`);
        } else if (task.status === 'done') {
          updateFields.push(`completed_at = NULL`);
        }
      }
      if (updates.priority !== undefined) {
        updateFields.push(`priority = $${paramCount++}`);
        values.push(updates.priority);
      }
      if (updates.assigneeId !== undefined) {
        updateFields.push(`assignee_id = $${paramCount++}`);
        values.push(updates.assigneeId || null);
      }
      if (updates.dueDate !== undefined) {
        updateFields.push(`due_date = $${paramCount++}`);
        values.push(updates.dueDate || null);
      }

      if (updateFields.length === 0) {
        return res.status(400).json({ error: 'No valid fields to update' });
      }

      updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(taskId);

      const query = `
        UPDATE tasks 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount}
        RETURNING *
      `;

      const result = await db.query(query, values);
      const updatedTask = result.rows[0];

      // Log activity
      await db.query(
        `INSERT INTO activity_log (workspace_id, task_id, user_id, action, details)
         VALUES ($1, $2, $3, 'task_updated', $4)`,
        [task.workspace_id, taskId, req.user.userId, JSON.stringify(updates)]
      );

      res.json({ message: 'Task updated successfully', task: updatedTask });
    } catch (error) {
      console.error('Error updating task:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// Delete task
router.delete('/:id', async (req, res) => {
  try {
    const taskId = req.params.id;

    // Get task and verify access
    const taskResult = await db.query(
      `SELECT t.workspace_id, wm.role
       FROM tasks t
       JOIN workspace_members wm ON t.workspace_id = wm.workspace_id
       WHERE t.id = $1 AND wm.user_id = $2`,
      [taskId, req.user.userId]
    );

    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found or access denied' });
    }

    await db.query('DELETE FROM tasks WHERE id = $1', [taskId]);

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get task comments
router.get('/:id/comments', async (req, res) => {
  try {
    const taskId = req.params.id;

    // Verify access to task
    const accessCheck = await db.query(
      `SELECT t.id 
       FROM tasks t
       JOIN workspace_members wm ON t.workspace_id = wm.workspace_id
       WHERE t.id = $1 AND wm.user_id = $2`,
      [taskId, req.user.userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await db.query(
      `SELECT c.*, u.username, u.full_name, u.avatar_url
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.task_id = $1
       ORDER BY c.created_at ASC`,
      [taskId]
    );

    res.json({ comments: result.rows });
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add comment to task
router.post('/:id/comments',
  [body('content').isLength({ min: 1 }).trim()],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const taskId = req.params.id;
      const { content } = req.body;

      // Verify access
      const accessCheck = await db.query(
        `SELECT t.workspace_id
         FROM tasks t
         JOIN workspace_members wm ON t.workspace_id = wm.workspace_id
         WHERE t.id = $1 AND wm.user_id = $2`,
        [taskId, req.user.userId]
      );

      if (accessCheck.rows.length === 0) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const result = await db.query(
        `INSERT INTO comments (task_id, user_id, content)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [taskId, req.user.userId, content]
      );

      const comment = result.rows[0];

      res.status(201).json({ message: 'Comment added successfully', comment });
    } catch (error) {
      console.error('Error adding comment:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
