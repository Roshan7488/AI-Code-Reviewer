import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import ai_router from "./routes/code_review_routes.js";
//config();
const app = express();

app.use(cors({
    origin: 'https://ai-code-reviewer-frontend-8vg3.onrender.com'
}));

app.use(express.json());
app.use('/api', ai_router);
app.use('/',(req,res)=>{
  res.send("Hello world");
})

const PORT = process.env.PORT || 3000;

app.listen(PORT,()=>{
  console.log(`App is running on ${PORT}`);
})
