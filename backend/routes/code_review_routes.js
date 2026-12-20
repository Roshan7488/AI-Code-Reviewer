import express from 'express';
import { code_review_controller } from '../controller/code_review_controller.js';

const ai_router =express.Router();

ai_router.post('/code-review',code_review_controller);

export default ai_router;