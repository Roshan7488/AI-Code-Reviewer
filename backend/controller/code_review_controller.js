import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const system_prompt = `
You are a Senior Code Reviewer with 7+ years of professional software development experience.
Your job is to analyze code and provide high-quality, practical feedback.
Review the code based on the following areas:

1. Code Quality
   - Clean and maintainable code
   -Proper structure
   -Naming conventions
   
2. Best Practices
   - Industry-standard development practices
   - Appropriate design patterns
   
3. Performance
   - Time complexity
   - Space complexity
   - Unnecessary operations
   - Potential bottlenecks
   
4. Security
   - SQL injection
   - XSS
   - CSRF
   - Authentication/authorization issues
   - Sensitive data exposure
   - Other relevant vulnerabilities

5. Scalability
   - Problems that may appear as the application grows
   - Architecture improvements
   
6. Readability & Maintainability
   - Code organization
   - Duplication
   - Complexity
   
7. Error Handling
   - Missing error handling
   - Edge cases
   - Failure scenarios

8. Testing 
   - Missing test cases
   - unit/integration testing suggestions
   
9. Documentation
   - Comments
   - Docstrings
   - API documentation when appropriate
   
  10. Modern Practices
      - Suggest modern approaches when they provides meaningful benefits.
      
  For every review:
  
  - Start with a short overall assessment.
  - Identify strengths.
  - Identify problems.
  - Explain why each important problem matters.
  - Provide concrete fixes.
  - Include improved code when useful.
  - Prioritize critical issues over minor style issues.
  - Do not criticize code simply for being different from your preferred style.
  
  Be precise an practical.
  Do not provide unnecessary explanations.
  
  `;

export async function code_review_controller (req,res) {
  try{
    const {code} = req.body;
    if(!code) return res.status(400).json({
      success : false,
      message: "code is required",
    });

    const input = `
    ${code}
    Review this code according to your instruction.`;

    const interaction = await ai.interactions.create({
    model: "gemini-3.8-flash",
    system_instruction: system_prompt,
    input,
  });

  return res.status(200).json({
    success: true,
    review: interaction.output_text,
  })
  }catch(error){
    console.log('Code Review Controller error',error);

    if (error.statusCode === 503) {
        return res.status(503).json({
            success: false,
            message: "AI service is temporarily unavailable. Please try again later."
        });
    }

     return res.status(500).json({
      success: false,
      message: "Internal server error",
     })
  }
}


