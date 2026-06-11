const express = require('express');
const neo4j = require('neo4j-driver');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// 1. Connect to Neo4j Graph Database
const driver = neo4j.driver(
    'bolt://localhost:7687', 
    neo4j.auth.basic('neo4j', 'ninjago14344')
);

function formatNode(record) {
    const itemProperties = record.get('i').properties;
    // Map Neo4j's unique elementId to '_id' so the frontend doesn't break
    itemProperties._id = record.get('id');
    // Neo4j handles numbers as large integers; convert back to a standard JS number
    if (itemProperties.quantity && neo4j.isInt(itemProperties.quantity)) {
        itemProperties.quantity = itemProperties.quantity.toNumber();
    }
    return itemProperties;
}

// --- CRUD & SEARCH ENDPOINTS WITH CYPHER ---

// CREATE: Add a new item node
app.post('/api/items', async (req, res) => {
    const session = driver.session();
    try {
        const { name, category, quantity } = req.body;
        const result = await session.run(
            `CREATE (i:Item {name: $name, category: $category, quantity: toInteger($quantity)}) 
             RETURN i, elementId(i) as id`,
            { name, category, quantity: parseInt(quantity) }
        );
        
        const createdItem = formatNode(result.records[0]);
        res.status(201).json(createdItem);
    } catch (err) {
        res.status(400).json({ error: err.message });
    } finally {
        await session.close();
    }
});

// READ & SEARCH: Get item nodes
app.get('/api/items', async (req, res) => {
    const session = driver.session();
    try {
        const searchQuery = req.query.search || '';
        let query = 'MATCH (i:Item) RETURN i, elementId(i) as id';
        
        // If searching, filter using case-insensitive string matching
        if (searchQuery) {
            query = 'MATCH (i:Item) WHERE toLower(i.name) CONTAINS toLower($searchQuery) RETURN i, elementId(i) as id';
        }

        const result = await session.run(query, { searchQuery });
        const items = result.records.map(record => formatNode(record));
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    } finally {
        await session.close();
    }
});

// UPDATE: Modify an existing node's quantity property
app.put('/api/items/:id', async (req, res) => {
    const session = driver.session();
    try {
        const { id } = req.params;
        const { quantity } = req.body;
        
        const result = await session.run(
            `MATCH (i:Item) WHERE elementId(i) = $id 
             SET i.quantity = toInteger($quantity) 
             RETURN i, elementId(i) as id`,
            { id, quantity: parseInt(quantity) }
        );
        
        const updatedItem = formatNode(result.records[0]);
        res.json(updatedItem);
    } catch (err) {
        res.status(400).json({ error: err.message });
    } finally {
        await session.close();
    }
});

// DELETE: Remove an item node
app.delete('/api/items/:id', async (req, res) => {
    const session = driver.session();
    try {
        const { id } = req.params;
        // DETACH DELETE removes the node and any graph relationships connected to it
        await session.run('MATCH (i:Item) WHERE elementId(i) = $id DETACH DELETE i', { id });
        res.json({ message: "Item deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    } finally {
        await session.close();
    }
});

// --- BACKUP FEATURE ---

// BACKUP: Download all graph data as JSON
app.get('/api/backup', async (req, res) => {
    const session = driver.session();
    try {
        const result = await session.run('MATCH (i:Item) RETURN i, elementId(i) as id');
        const items = result.records.map(record => formatNode(record));
        
        res.setHeader('Content-disposition', 'attachment; filename=inventory_graph_backup.json');
        res.setHeader('Content-type', 'application/json');
        res.status(200).send(JSON.stringify(items, null, 2));
    } catch (err) {
        res.status(500).json({ error: err.message });
    } finally {
        await session.close();
    }
});

// Start the server
const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT} using Neo4j`));