const express = require('express');
const multer = require('multer');
const axios = require('axios');
const cors = require('cors');
const FormData = require('form-data');

const app = express();
const port = 3001;

// Use CORS to allow requests from the frontend
app.use(cors());

// Set up multer for in-memory file storage
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

const PYTHON_SERVICE_URL = 'http://127.0.0.1:8000/profile';

/**
 * POST /upload
 * 
 * This endpoint receives a single file upload from the frontend.
 * It then forwards this file to the Python FastAPI service for profiling.
 * The response from the Python service is then sent back to the frontend.
 */
app.post('/upload', upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).send({ message: 'No file uploaded.' });
    }

    try {
        // Create a new FormData instance to send to the Python service
        const formData = new FormData();
        
        // Append the file buffer from multer.
        // It's important to include the original filename.
        formData.append('file', req.file.buffer, req.file.originalname);

        // Make the POST request to the Python service
        const response = await axios.post(PYTHON_SERVICE_URL, formData, {
            headers: {
                ...formData.getHeaders(),
            },
        });

        // Send the response from the Python service back to the original client
        res.status(200).json(response.data);

    } catch (error) {
        console.error('Error forwarding file to Python service:', error.message);
        
        // Handle errors from the Python service if available
        if (error.response) {
            console.error('Python service responded with:', error.response.data);
            return res.status(error.response.status).send(error.response.data);
        }
        
        // Generic server error if the Python service is down or there's a network issue
        res.status(500).send({ message: 'Failed to process file.' });
    }
});

app.listen(port, () => {
    console.log(`Node.js gateway server listening at http://localhost:${port}`);
});
