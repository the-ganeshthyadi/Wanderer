# DataInsights AI - Backend

This directory contains the backend services for the DataInsights AI application. The backend is split into two main components:

1.  **Node.js (Express) Gateway**: A server that handles requests from the frontend, manages file uploads, and acts as a gateway to the Python processing service.
2.  **Python (FastAPI) Processor**: A high-performance service responsible for the actual data analysis, including parsing CSVs and generating data profiles using the pandas library.

## Prerequisites

-   [Node.js](https://nodejs.org/) (v18 or later)
-   [Python](https://www.python.org/) (v3.9 or later) and `pip`

## Setup and Installation

### 1. Python Service (FastAPI)

First, set up the Python environment and install the required packages.

```bash
# Navigate to the Python service directory
cd backend/python

# (Recommended) Create and activate a virtual environment
python -m venv venv
source venv/bin/activate  # On Windows, use `venv\Scripts\activate`

# Install dependencies
pip install -r requirements.txt
```

### 2. Node.js Service (Express)

Next, set up the Node.js server and install its dependencies.

```bash
# Navigate to the Node.js service directory from the root
cd backend/node

# Install npm packages
npm install
```

## Running the Backend

Both the Python and Node.js services must be running simultaneously for the application to work correctly. It is recommended to run each command in a separate terminal window.

### 1. Start the Python FastAPI Server

The FastAPI server handles the data processing. It must be running so the Node.js server can forward requests to it.

```bash
# In the backend/python directory
uvicorn main.py.md:app --reload
```

-   `main.py.md` refers to your Python source file.
-   `app` refers to the `app` object created inside `main.py.md`.
-   `--reload` makes the server restart after code changes.

By default, the FastAPI server will run on `http://127.0.0.1:8000`.

### 2. Start the Node.js Express Server

The Node.js server is the main gateway for the frontend.

```bash
# In the backend/node directory
npm start
```

This command runs the `server.js` file. By default, the Node.js server will run on `http://localhost:3001`.

---

Once both servers are running, you can use the frontend application, and any data uploads will be processed through this backend system.