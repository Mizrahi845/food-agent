import { tool, type UIMessageStreamWriter } from "ai";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { z } from "zod";
import type { ChatMessage } from "@/lib/types";

type RetrieveRecipesProps = {
  dataStream: UIMessageStreamWriter<ChatMessage>;
  messages: ChatMessage[];
};

interface RecipeMetadata {
  recipe_name: string;
  prep_time: number;
  cook_time: number;
  total_time: number;
  servings: number;
  rating: number;
  cuisine_path: string;
  url: string;
  nutrition: string;
  timing: string;
  content: string;
}

interface RecipeMatch {
  id: string;
  score: number;
  metadata: RecipeMetadata;
}

export const retrieveRecipes = ({ dataStream, messages: _messages }: RetrieveRecipesProps) =>
  tool({
    description: "Search for recipes based on user's dietary preferences, ingredients, cuisine type, cooking time, or any other recipe-related criteria. Use this when the user asks for recipe recommendations, meal suggestions, or wants to find specific types of recipes. This tool has access to the full chat history and can use context from previous conversations to provide better recommendations.",
    inputSchema: z.object({
      query: z.string().describe("The user's recipe search query (e.g., 'quick pasta recipes', 'healthy breakfast ideas', 'vegetarian Indian dishes')"),
      maxResults: z.number().optional().default(5).describe("Maximum number of recipes to return (default: 5)"),
      cuisineFilter: z.string().optional().describe("Optional cuisine filter (e.g., 'Italian', 'Mexican', 'Asian')"),
      maxPrepTime: z.number().optional().describe("Maximum preparation time in minutes"),
      maxCookTime: z.number().optional().describe("Maximum cooking time in minutes"),
      minRating: z.number().optional().describe("Minimum rating (1-5 stars)"),
    }),
    execute: async ({ query, maxResults = 5, cuisineFilter, maxPrepTime, maxCookTime, minRating }) => {
      try {
        // Initialize Google AI client for embeddings
        const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || "AIzaSyB-Wr7uAFOvJ0iPlwdG4UIoECngMqK-6l4");
        
        // Generate embedding for the user query
        const model = genAI.getGenerativeModel({ model: "gemini-embedding-exp-03-07" });
        const embeddingResult = await model.embedContent(query);
        const queryEmbedding = embeddingResult.embedding.values;

        // Initialize Pinecone client
        const pc = new Pinecone({
          apiKey: process.env.PINECONE_API_KEY || "pcsk_2DWfGG_GnLHWrjdqffMrT24GbPdVpVEse5dhZtrk1pwJa7zdzt28q4DefzttrfHfXmLRow"
        });
        
        const index = pc.index("food-recipe2");

        // Build filter for Pinecone query
        const filter: any = {};
        
        if (cuisineFilter) {
          filter.cuisine_path = { $eq: cuisineFilter };
        }
        
        if (maxPrepTime) {
          filter.prep_time = { $lte: maxPrepTime };
        }
        
        if (maxCookTime) {
          filter.cook_time = { $lte: maxCookTime };
        }
        
        if (minRating) {
          filter.rating = { $gte: minRating };
        }

        // Query Pinecone
        const queryResponse = await index.namespace("recipes").query({
          vector: queryEmbedding,
          topK: maxResults,
          includeMetadata: true,
          filter: Object.keys(filter).length > 0 ? filter : undefined,
        });

        const recipes: RecipeMatch[] = queryResponse.matches?.map(match => ({
          id: match.id,
          score: match.score || 0,
          metadata: match.metadata as unknown as RecipeMetadata,
        })) || [];

        if (recipes.length === 0) {
          return {
            success: false,
            message: "No recipes found matching your criteria. Try adjusting your search terms or filters.",
            recipes: [],
          };
        }

        // Format recipes for display
        const formattedRecipes = recipes.map(recipe => {
          const nutrition = recipe.metadata.nutrition ? JSON.parse(recipe.metadata.nutrition) : {};
          const timing = recipe.metadata.timing ? JSON.parse(recipe.metadata.timing) : {};
          
          return {
            id: recipe.id,
            name: recipe.metadata.recipe_name,
            prepTime: recipe.metadata.prep_time,
            cookTime: recipe.metadata.cook_time,
            totalTime: recipe.metadata.total_time,
            servings: recipe.metadata.servings,
            rating: recipe.metadata.rating,
            cuisine: recipe.metadata.cuisine_path,
            url: recipe.metadata.url,
            nutrition,
            timing,
            content: recipe.metadata.content,
            relevanceScore: recipe.score,
          };
        });

        return {
          success: true,
          message: `Found ${recipes.length} recipe(s) matching your search criteria.`,
          recipes: formattedRecipes,
          searchQuery: query,
          filters: {
            cuisine: cuisineFilter,
            maxPrepTime,
            maxCookTime,
            minRating,
          },
        };

      } catch (error) {
        console.error("Error retrieving recipes:", error);
        return {
          success: false,
          message: "Sorry, I encountered an error while searching for recipes. Please try again.",
          recipes: [],
          error: error instanceof Error ? error.message : "Unknown error",
        };
      }
    },
  });
