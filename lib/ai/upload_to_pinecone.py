from typing import List, Dict, Any
import csv
import json
import time
import os
from dataclasses import dataclass
from pinecone import Pinecone
from google import genai
from google.genai import types
import numpy as np

@dataclass
class RecipeChunk:
    chunk_id: str
    content: str
    recipe_name: str
    prep_time: int
    cook_time: int
    total_time: int
    servings: int
    rating: float
    cuisine_path: str
    url: str
    nutrition: Dict[str, Any]
    timing: Dict[str, Any]

class RecipeVectorDBManager:
    def __init__(self):
        # Initialize Pinecone client
        self.pc = Pinecone(api_key="pcsk_2DWfGG_GnLHWrjdqffMrT24GbPdVpVEse5dhZtrk1pwJa7zdzt28q4DefzttrfHfXmLRow")
        self.index_name = "food-recipe2"
        self.index = None
        self.client = genai.Client(api_key="AIzaSyB-Wr7uAFOvJ0iPlwdG4UIoECngMqK-6l4")
        self._ensure_index_exists()
        
    def _ensure_index_exists(self):
        """Create the index if it doesn't exist"""
        try:
            # Check if index exists
            existing_indexes = [index.name for index in self.pc.list_indexes()]
            
            if self.index_name not in existing_indexes:
                print(f"Creating Pinecone index '{self.index_name}'...")
                
                # Create the index with appropriate dimensions for Gemini embeddings
                # Gemini embedding-exp-03-07 has 3072 dimensions
                self.pc.create_index(
                    name=self.index_name,
                    dimension=3072,  # Gemini embedding dimension
                    metric="cosine",
                    spec={
                        "serverless": {
                            "cloud": "aws",
                            "region": "us-east-1"
                        }
                    }
                )
                
                print(f"Index '{self.index_name}' created successfully!")
                
                # Wait for index to be ready
                print("Waiting for index to be ready...")
                while not self.pc.describe_index(self.index_name).status['ready']:
                    time.sleep(1)
                print("Index is ready!")
            else:
                print(f"Index '{self.index_name}' already exists")
            
            # Connect to the index
            self.index = self.pc.Index(self.index_name)
            
        except Exception as e:
            print(f"Error ensuring index exists: {e}")
            raise
        
    def embed_batch_google(self, texts: List[str], max_retries: int = 10) -> List[List[float]]:
        """Generate embeddings using Google's Gemini embedding model with retry logic"""
        retries = 0
        
        while True:
            try:
                # Process all texts in a single API call
                result = self.client.models.embed_content(
                    model="models/gemini-embedding-exp-03-07",
                    contents=texts,
                )
                # Extract embeddings from the response object
                embeddings = [embedding.values for embedding in result.embeddings]
                return embeddings
            except Exception as error:
                if "429" in str(error) and retries < max_retries:
                    wait_time = 20 * (retries + 1)
                    print(f"Rate limit hit (429). Retrying in {wait_time} seconds... (Attempt {retries + 1}/{max_retries})")
                    time.sleep(wait_time)
                    retries += 1
                else:
                    raise error

    def parse_nutrition(self, nutrition_str: str) -> Dict[str, Any]:
        """Parse nutrition string into structured data"""
        if not nutrition_str or nutrition_str.strip() == "":
            return {}
        
        nutrition_dict = {}
        try:
            # Split by comma and process each nutrition item
            items = nutrition_str.split(',')
            for item in items:
                item = item.strip()
                if '%' in item:
                    # Extract nutrient name and percentage
                    parts = item.split('%')
                    if len(parts) >= 2:
                        nutrient_info = parts[0].strip()
                        percentage = parts[1].strip()
                        
                        # Try to extract nutrient name and value
                        if ' ' in nutrient_info:
                            nutrient_parts = nutrient_info.rsplit(' ', 1)
                            if len(nutrient_parts) == 2:
                                nutrient_name = nutrient_parts[0].strip()
                                nutrient_value = nutrient_parts[1].strip()
                                nutrition_dict[nutrient_name] = {
                                    'value': nutrient_value,
                                    'percentage': percentage
                                }
                else:
                    # Handle items without percentage
                    if ' ' in item:
                        parts = item.rsplit(' ', 1)
                        if len(parts) == 2:
                            nutrition_dict[parts[0].strip()] = parts[1].strip()
        except Exception as e:
            print(f"Error parsing nutrition: {e}")
            nutrition_dict['raw'] = nutrition_str
            
        return nutrition_dict

    def parse_timing(self, timing_str: str) -> Dict[str, Any]:
        """Parse timing string into structured data"""
        if not timing_str or timing_str.strip() == "":
            return {}
        
        timing_dict = {}
        try:
            # Split by comma and process each timing item
            items = timing_str.split(',')
            for item in items:
                item = item.strip()
                if ':' in item:
                    key_value = item.split(':', 1)
                    if len(key_value) == 2:
                        timing_dict[key_value[0].strip()] = key_value[1].strip()
        except Exception as e:
            print(f"Error parsing timing: {e}")
            timing_dict['raw'] = timing_str
            
        return timing_dict

    def safe_int(self, value: str) -> int:
        """Safely convert string to int, return 0 if conversion fails"""
        try:
            return int(value) if value and value.strip() else 0
        except (ValueError, TypeError):
            return 0

    def safe_float(self, value: str) -> float:
        """Safely convert string to float, return 0.0 if conversion fails"""
        try:
            return float(value) if value and value.strip() else 0.0
        except (ValueError, TypeError):
            return 0.0

    def create_recipe_content(self, row: Dict[str, str]) -> str:
        """Create comprehensive content for recipe embedding"""
        content_parts = []
        
        # Recipe name and basic info
        if row.get('recipe_name'):
            content_parts.append(f"Recipe: {row['recipe_name']}")
        
        # Timing information
        if row.get('prep_time'):
            content_parts.append(f"Prep time: {row['prep_time']}")
        if row.get('cook_time'):
            content_parts.append(f"Cook time: {row['cook_time']}")
        if row.get('total_time'):
            content_parts.append(f"Total time: {row['total_time']}")
        
        # Servings
        if row.get('servings'):
            content_parts.append(f"Serves: {row['servings']}")
        
        # Rating
        if row.get('rating'):
            content_parts.append(f"Rating: {row['rating']}/5")
        
        # Cuisine type
        if row.get('cuisine_path'):
            content_parts.append(f"Cuisine: {row['cuisine_path']}")
        
        # Ingredients
        if row.get('ingredients'):
            content_parts.append(f"Ingredients: {row['ingredients']}")
        
        # Directions
        if row.get('directions'):
            content_parts.append(f"Directions: {row['directions']}")
        
        # Nutrition information
        if row.get('nutrition'):
            content_parts.append(f"Nutrition: {row['nutrition']}")
        
        return "\n\n".join(content_parts)

    def load_and_process_recipes(self, csv_path: str) -> List[RecipeChunk]:
        """Load recipes from CSV and create chunks for embedding"""
        print(f"Loading recipes from {csv_path}...")
        
        recipe_chunks = []
        
        with open(csv_path, 'r', encoding='utf-8') as file:
            csv_reader = csv.DictReader(file)
            
            for idx, row in enumerate(csv_reader):
                # Skip first 1000 recipes (already uploaded)
                if idx < 1000:
                    continue
                # Process next 50000 recipes
                if idx >= 51000:
                    break
                    
                try:
                    # Create comprehensive content for embedding
                    content = self.create_recipe_content(row)
                    
                    # Parse nutrition and timing
                    nutrition = self.parse_nutrition(row.get('nutrition', ''))
                    timing = self.parse_timing(row.get('timing', ''))
                    
                    # Create recipe chunk
                    chunk = RecipeChunk(
                        chunk_id=f"recipe_{idx}",
                        content=content,
                        recipe_name=row.get('recipe_name', ''),
                        prep_time=self.safe_int(row.get('prep_time', '0')),
                        cook_time=self.safe_int(row.get('cook_time', '0')),
                        total_time=self.safe_int(row.get('total_time', '0')),
                        servings=self.safe_int(row.get('servings', '0')),
                        rating=self.safe_float(row.get('rating', '0.0')),
                        cuisine_path=row.get('cuisine_path', ''),
                        url=row.get('url', ''),
                        nutrition=nutrition,
                        timing=timing
                    )
                    
                    recipe_chunks.append(chunk)
                    
                    if (idx + 1) % 100 == 0:
                        print(f"Processed {idx + 1} recipes (range: 1000-51000)...")
                        
                except Exception as e:
                    print(f"Error processing recipe {idx}: {e}")
                    continue
        
        print(f"Successfully processed {len(recipe_chunks)} recipe chunks (recipes 1000-51000)")
        return recipe_chunks

    def upload_recipes_to_pinecone(self, recipe_chunks: List[RecipeChunk], namespace: str = "recipes", batch_size: int = 100):
        """Upload recipe chunks to Pinecone in batches"""
        print(f"Starting upload of {len(recipe_chunks)} recipes to Pinecone...")
        
        total_uploaded = 0
        
        for i in range(0, len(recipe_chunks), batch_size):
            batch = recipe_chunks[i:i + batch_size]
            print(f"Processing batch {i//batch_size + 1}/{(len(recipe_chunks) + batch_size - 1)//batch_size}")
            
            try:
                # Extract content for embedding
                contents = [chunk.content for chunk in batch]
                
                # Generate embeddings
                print(f"Generating embeddings for batch of {len(contents)} recipes...")
                embeddings = self.embed_batch_google(contents)
                
                # Prepare vectors for upload
                vectors = []
                for j, chunk in enumerate(batch):
                    metadata = {
                        "recipe_name": chunk.recipe_name,
                        "prep_time": chunk.prep_time,
                        "cook_time": chunk.cook_time,
                        "total_time": chunk.total_time,
                        "servings": chunk.servings,
                        "rating": chunk.rating,
                        "cuisine_path": chunk.cuisine_path,
                        "url": chunk.url,
                        "nutrition": json.dumps(chunk.nutrition),
                        "timing": json.dumps(chunk.timing),
                        "content": chunk.content
                    }
                    
                    vectors.append({
                        "id": chunk.chunk_id,
                        "values": embeddings[j],
                        "metadata": metadata
                    })
                
                # Upload to Pinecone
                print(f"Uploading batch to Pinecone...")
                self.index.upsert(vectors=vectors, namespace=namespace)
                
                total_uploaded += len(batch)
                print(f"Successfully uploaded {total_uploaded}/{len(recipe_chunks)} recipes")
                
                # Small delay to avoid rate limiting
                time.sleep(1)
                
            except Exception as e:
                print(f"Error uploading batch {i//batch_size + 1}: {e}")
                continue
        
        print(f"Upload complete! Total recipes uploaded: {total_uploaded}")

    def clear_namespace(self, namespace: str = "recipes"):
        """Clear all vectors from a namespace (use with caution!)"""
        print(f"Clearing namespace '{namespace}'...")
        try:
            # Delete all vectors in the namespace
            self.index.delete(delete_all=True, namespace=namespace)
            print(f"Successfully cleared namespace '{namespace}'")
        except Exception as e:
            print(f"Error clearing namespace: {e}")

def main():
    """Main function to run the recipe upload process"""
    # Initialize the vector DB manager
    db_manager = RecipeVectorDBManager()
    
    # Path to the recipes CSV file
    csv_path = "/Users/danielbenassaya/Code/personal/food-agent/lib/ai/files_to_upload/recipes.csv"
    
    # Check if file exists
    if not os.path.exists(csv_path):
        print(f"Error: CSV file not found at {csv_path}")
        return
    
    try:
        # Load and process recipes
        recipe_chunks = db_manager.load_and_process_recipes(csv_path)
        
        if not recipe_chunks:
            print("No recipes to upload!")
            return
        
        # Optional: Clear existing data (uncomment if needed)
        # db_manager.clear_namespace("recipes")
        
        # Upload recipes to Pinecone
        db_manager.upload_recipes_to_pinecone(recipe_chunks, namespace="recipes")
        
        print("Recipe upload process completed successfully!")
        
    except Exception as e:
        print(f"Error in main process: {e}")

if __name__ == "__main__":
    main()
