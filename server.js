const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// 1. Connect to MongoDB (Replace with your own MongoDB URI if using Atlas)
mongoose.connect('mongodb://localhost:27017/cafe_inventory')
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log(err));

// 2. Define the MongoDB Schema & Model
const itemSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, required: true },
    quantity: { type: Number, required: true }
});
const Item = mongoose.model('Item', itemSchema);

// --- CRUD & SEARCH ENDPOINTS ---

// CREATE: Add a new item
app.post('/api/items', async (req, res) => {
    try {
        const newItem = new Item(req.body);
        await newItem.save();
        res.status(201).json(newItem);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// READ & SEARCH: Get items (with optional search query)
app.get('/api/items', async (req, res) => {
    try {
        const searchQuery = req.query.search;
        let query = {};
        
        // If a search term exists, search by item name (case-insensitive)
        if (searchQuery) {
            query.name = { $regex: searchQuery, $options: 'i' };
        }
        
        const items = await Item.find(query);
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// UPDATE: Modify an existing item's quantity
app.put('/api/items/:id', async (req, res) => {
    try {
        const updatedItem = await Item.findByIdAndUpdate(req.params.id, req.body, { new: true });
        res.json(updatedItem);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// DELETE: Remove an item
app.delete('/api/items/:id', async (req, res) => {
    try {
        await Item.findByIdAndDelete(req.params.id);
        res.json({ message: "Item deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- BACKUP FEATURE ---

// BACKUP: Download all data as JSON
app.get('/api/backup', async (req, res) => {
    try {
        const items = await Item.find({});
        // Set headers to trigger a file download in the browser
        res.setHeader('Content-disposition', 'attachment; filename=inventory_backup.json');
        res.setHeader('Content-type', 'application/json');
        res.status(200).send(JSON.stringify(items, null, 2));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Start the server
const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));