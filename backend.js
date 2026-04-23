import 'dotenv/config.js';
import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGODB_DB || 'activity_app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let tasksCollection;

app.use(express.json());
app.use(express.static(__dirname));

app.get('/api/tasks', async (req, res) => {
	try {
		const tasks = await tasksCollection
			.find({})
			.sort({ createdAt: -1 })
			.toArray();

		res.json(tasks);
	} catch (error) {
		res.status(500).json({ message: 'Failed to load tasks' });
	}
});

app.post('/api/tasks', async (req, res) => {
	try {
		const title = String(req.body.title || '').trim();
		const details = String(req.body.details || '').trim();

		if (!title) {
			return res.status(400).json({ message: 'Title is required' });
		}

		const task = {
			title,
			details,
			done: false,
			createdAt: new Date()
		};

		const result = await tasksCollection.insertOne(task);
		res.status(201).json({ ...task, _id: result.insertedId });
	} catch (error) {
		res.status(500).json({ message: 'Failed to create task' });
	}
});

app.patch('/api/tasks/:id/toggle', async (req, res) => {
	try {
		const { id } = req.params;
		const task = await tasksCollection.findOne({ _id: new ObjectId(id) });

		if (!task) {
			return res.status(404).json({ message: 'Task not found' });
		}

		await tasksCollection.updateOne(
			{ _id: new ObjectId(id) },
			{ $set: { done: !task.done } }
		);

		const updatedTask = await tasksCollection.findOne({ _id: new ObjectId(id) });
		res.json(updatedTask);
	} catch (error) {
		res.status(500).json({ message: 'Failed to update task' });
	}
});

app.delete('/api/tasks/:id', async (req, res) => {
	try {
		const { id } = req.params;
		const result = await tasksCollection.deleteOne({ _id: new ObjectId(id) });

		if (!result.deletedCount) {
			return res.status(404).json({ message: 'Task not found' });
		}

		res.json({ message: 'Task deleted' });
	} catch (error) {
		res.status(500).json({ message: 'Failed to delete task' });
	}
});

app.get(/.*/, (req, res) => {
	res.sendFile(path.join(__dirname, 'index.html'));
});

async function startServer() {
	const client = new MongoClient(mongoUri);

	try {
		await client.connect();
		const db = client.db(dbName);
		tasksCollection = db.collection('tasks');

		await tasksCollection.createIndex({ createdAt: -1 });

		app.listen(port, () => {
			console.log(`Server is running on http://localhost:${port}`);
			console.log(`Connected to MongoDB database: ${dbName}`);
		});
	} catch (error) {
		console.error('Unable to start server:', error.message);
		process.exit(1);
	}
}

startServer();
