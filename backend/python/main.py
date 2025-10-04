from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
import pandas as pd
import io
import numpy as np

# Create a FastAPI app instance
app = FastAPI()

def get_column_type(series: pd.Series):
    """
    Determine the column type based on its data.
    """
    non_null_count = series.count()
    if non_null_count == 0:
        return 'text' # Default for empty columns

    # Attempt to convert to numeric
    numeric_series = pd.to_numeric(series, errors='coerce')
    non_null_numeric = numeric_series.count()
    if non_null_numeric / non_null_count > 0.9:
        return 'numeric'

    # Attempt to convert to datetime
    try:
        datetime_series = pd.to_datetime(series, errors='coerce', infer_datetime_format=True)
        non_null_datetime = datetime_series.count()
        if non_null_datetime / non_null_count > 0.8:
            return 'date'
    except Exception:
        pass
        
    # Check for categorical
    unique_ratio = series.nunique() / non_null_count
    if unique_ratio < 0.5 and series.nunique() < 50:
        return 'categorical'
        
    return 'text'

@app.post("/profile")
async def profile_csv(file: UploadFile = File(...)):
    """
    Accepts a CSV file, profiles it using pandas, and returns the results.
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a CSV.")

    try:
        # Read the uploaded file content into a string
        contents = await file.read()
        
        # Use pandas to read the CSV from the string
        # Use a try-except block to handle potential parsing errors with different encodings
        try:
            csv_string = str(contents, 'utf-8')
            df = pd.read_csv(io.StringIO(csv_string))
        except UnicodeDecodeError:
            csv_string = str(contents, 'latin1') # Fallback to latin1
            df = pd.read_csv(io.StringIO(csv_string))


        if df.empty:
            raise HTTPException(status_code=400, detail="CSV file is empty or could not be parsed.")

        # Generate profile for each column
        profiles = []
        for col in df.columns:
            column_series = df[col]
            col_type = get_column_type(column_series)
            
            stats = {
                "count": int(column_series.size),
                "nulls": int(column_series.isnull().sum())
            }

            if col_type == 'numeric':
                # Replace inf with NaN for calculations
                numeric_col = column_series.replace([np.inf, -np.inf], np.nan).dropna()
                stats["mean"] = round(float(numeric_col.mean()), 2) if not numeric_col.empty else 0
                stats["min"] = round(float(numeric_col.min()), 2) if not numeric_col.empty else 0
                stats["max"] = round(float(numeric_col.max()), 2) if not numeric_col.empty else 0
            
            if col_type == 'categorical':
                stats["unique"] = int(column_series.nunique())

            profile = {
                "name": col,
                "type": col_type,
                "stats": stats
            }
            profiles.append(profile)

        # Prepare the full dataset for the response
        # Replace NaN with None(null) for JSON compatibility
        df_full = df.replace({np.nan: None})
        full_dataset = df_full.to_dict(orient='records')
        
        # Return both the profile and the full dataset
        return JSONResponse(content={
            "profile": profiles,
            "dataset": full_dataset
        })

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An error occurred while processing the file: {str(e)}")

# To run this app:
# 1. Make sure you are in the `backend/python` directory.
# 2. Run the command: uvicorn main:app --reload
