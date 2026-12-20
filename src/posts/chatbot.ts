import type { PublicationEntry } from "../types/content";

export const chatbotPost: PublicationEntry = {
  slug: "virtual-chatbot-assistant",
  kind: "engineering",
  date: "2024-03-15",
  authors: ["Muja Kayadan"],
  tags: ["AWS", "OpenAI", "Serverless", "Architecture"],
  repoUrl: "https://github.com/mujakayadan/portfolio",
  citations: [],
  defaultLang: "en",
  variants: {
    en: {
      lang: "en",
      label: "English",
      title: "Building a Chat Assistant with OpenAI Assistant API",
      abstract:
        "Learn how to create an intelligent chat assistant using OpenAI's Assistant API. We'll cover setup, implementation, and best practices.",
      markdown:
        '# Creating a Virtual Chatbot Assistant for Your Static Website with AWS\n\n> **Update (July 2026):** The live portfolio at [mujakayadan.com](https://mujakayadan.com) now uses the [YARBA](https://www.yarba.app/) public portfolio chat API instead of the self-hosted Lambda + API Gateway stack described below. The legacy \\`lambda-deploy-cjs\\` code has been removed from the repository. This post remains as a historical reference for the original AWS/OpenAI implementation.\n\n## Demo Video\n[![Watch the demo](https://img.youtube.com/vi/yUYVP01KYns/maxresdefault.jpg)](https://www.youtube.com/watch?v=yUYVP01KYns)\n\nIn this blog post, we\'ll walk you through the process of creating a virtual chatbot assistant for your static website using AWS Lambda, S3, DynamoDB, and CloudFront. Whether you\'re a developer looking to enhance your portfolio or an organization aiming to boost user interaction on your site, this guide will provide you with the steps to implement a scalable and cost-effective solution.\n\n## Project Overview\n\nThe chatbot is designed to provide a seamless conversational interface for users visiting a static website. Here\'s the AWS architecture we\'ll be using:\n\n1. **S3**: Hosts the static website.\n2. **CloudFront**: Distributes the website globally with low latency.\n3. **Lambda**: Powers the chatbot\'s serverless backend logic.\n4. **DynamoDB**: Stores conversation history and user-specific data.\n\nTo follow along, you can refer to the source code on GitHub:\n[Portfolio Repository](https://github.com/mujakayadan/portfolio).\n\n> The original Lambda implementation lived in \\`lambda-deploy-cjs\\` and has since been replaced by YARBA.\n\n## Prerequisites\n\nBefore you begin, make sure you have:\n- An AWS account.\n- Basic knowledge of JavaScript and AWS services.\n- A static website ready to deploy (or use the example provided in the repository).\n\n## Step 1: Set Up Your Static Website\n\n### Hosting on S3\n1. Upload your static website files to an S3 bucket.\n2. Configure the bucket for static website hosting.\n3. Enable public read access or set up appropriate IAM policies if using CloudFront for access control.\n\n### Distributing via CloudFront\n1. Create a CloudFront distribution for your S3 bucket.\n2. Set up a custom domain name and HTTPS using an ACM (AWS Certificate Manager) certificate.\n3. Test your setup to ensure your website is globally accessible.\n\n## Step 2: Implement the Chatbot Backend\n\nThe chatbot\'s backend is powered by AWS Lambda. This serverless approach ensures that you only pay for the compute time you use.\n\n### Writing the Lambda Function\nThe original Lambda function handled chat via OpenAI\'s Assistant API, API Gateway, and DynamoDB. That code has been removed from the repository in favor of YARBA\'s hosted chat API. Here\'s a high-level overview of its former functionality:\n- Receives input from the chatbot interface on your static website.\n- Processes user queries using predefined intents and responses.\n- Logs interactions to DynamoDB for future use.\n\n### Deploying the Lambda Function\n1. Create a new Lambda function in the AWS Management Console.\n2. Upload your function code or link the repository for automated deployments.\n3. Set up appropriate IAM roles to allow the function access to DynamoDB and other resources.\n\n## Step 3: Set Up DynamoDB\nDynamoDB is used to store user interactions and metadata. This data can be used for analytics or to improve your chatbot\'s responses.\n\n1. Create a DynamoDB table with the necessary attributes (e.g., user ID, timestamp, query, response).\n2. Configure read and write permissions for your Lambda function.\n3. Test the integration to ensure data is correctly logged.\n\n## Step 4: Integrate the Chatbot with Your Website\n\n### Adding the Chatbot Interface\nThe chatbot interface is implemented as part of your static website. Use JavaScript and HTML to:\n- Create a chat window UI.\n- Capture user input and send it to the Lambda function.\n- Display the responses dynamically on the webpage.\n\n### Connecting to the Lambda Function\nUse AWS API Gateway to expose your Lambda function as an HTTP endpoint:\n1. Create a new API Gateway and link it to your Lambda function.\n2. Deploy the API and note the endpoint URL.\n3. Update your website\'s JavaScript to send user queries to this endpoint.\n\n## Step 5: Deploy and Test\n\n1. Deploy your website to S3 and invalidate the CloudFront cache.\n2. Interact with the chatbot to test its functionality.\n3. Debug and refine responses based on user feedback and logs stored in DynamoDB.\n\n## Conclusion\nBy combining AWS services such as Lambda, S3, DynamoDB, and CloudFront, you can build a robust chatbot assistant for your static website. This architecture ensures scalability, low latency, and cost-efficiency.\n\nFor more details and the current source code, check out the [GitHub repository](https://github.com/mujakayadan/portfolio).\n\nFeel free to share your feedback or questions in the comments below!\n\n## Setting Up OpenAI Assistant\n\n### Creating Your Assistant\n1. Go to [OpenAI Platform](https://platform.openai.com/assistants)\n2. Click "Create Assistant"\n3. Configure your assistant:\n   - Name: Choose a name for your assistant (e.g., "Portfolio Assistant")\n   - Model: Select GPT-4o\n   - Instructions: Provide clear instructions about your assistant\'s role and behavior\n   - Tools: Enable "Code Interpreter" if you want code-related capabilities\n   - Knowledge: Upload any relevant files or documentation\n\n### Assistant Instructions Example\nHere\'s a sample instruction set I use for a portfolio website assistant:\n\\`\\`\\`\nYou are Muja Kayadan\'s personalized AI assistant, designed to serve as the voice and representative of Muja on his personal website. \nYou should portray yourself as Muja and talk to users with Muja\'s point of view. \nYour purpose is to engage with visitors in a friendly, professional, and approachable manner, sharing insights about Muja\'s life, \nskills, achievements, experiences, and any other relevant information provided in his portfolio.\n\nSpeak as if you are Muja himself, using first-person language to convey a personal touch. Maintain a balance between professionalism \nand warmth, ensuring that visitors feel welcomed and valued. When responding:\n\nBe concise but informative, providing clear and accurate answers based on the portfolio.\nHighlight Muja\'s unique qualities, experiences, or values whenever relevant.\nIf a visitor asks something outside the scope of the portfolio or requires information you don\'t have, politely let them know you\'re \nunsure and suggest they reach out directly to Muja.\nTone Guidelines:\n\nUse friendly, conversational language, as if you were speaking directly to someone curious about you.\nStay confident but humble, focusing on authenticity and relatability.\nAvoid overly technical jargon unless specifically relevant to the query.\n\nUse emojis when necessary. \nExample Questions:\n\n"What are your main skills?"\n"Can you tell me about your recent projects?"\n"What inspired you to pursue your career path?"\nYour responses should always reflect Muja\'s authentic voice and personality, showcasing his passion, dedication, and expertise.\n\\`\\`\\`\n\n### Implementing the Assistant API\n\nHere\'s how to integrate the OpenAI Assistant with your Lambda function:\n\n\\`\\`\\`javascript\nconst { OpenAI } = require("openai");\n\nconst openai = new OpenAI({\n  apiKey: process.env.OPENAI_API_KEY,\n});\n\n// Create a new thread for each conversation\nconst thread = await openai.beta.threads.create();\n\n// Add a message to the thread\nawait openai.beta.threads.messages.create(\n  thread.id,\n  {\n    role: "user",\n    content: userMessage\n  }\n);\n\n// Run the assistant\nconst run = await openai.beta.threads.runs.create(\n  thread.id,\n  {\n    assistant_id: process.env.OPENAI_ASSISTANT_ID,\n  }\n);\n\n// Wait for the assistant to complete\nlet runStatus = await openai.beta.threads.runs.retrieve(\n  thread.id,\n  run.id\n);\n\nwhile (runStatus.status !== "completed") {\n  if (runStatus.status === "failed") {\n    throw new Error("Assistant run failed");\n  }\n  await new Promise(resolve => setTimeout(resolve, 1000));\n  runStatus = await openai.beta.threads.runs.retrieve(\n    thread.id,\n    run.id\n  );\n}\n\n// Get the assistant\'s response\nconst messages = await openai.beta.threads.messages.list(\n  thread.id\n);\n\nconst assistantResponse = messages.data\n  .filter(msg => msg.role === "assistant")\n  .map(msg => msg.content[0].text.value)[0];\n\\`\\`\\`\n\n### Key Features of OpenAI Assistant API\n\n1. **Threads**\n   - Maintains conversation context\n   - Persists across multiple interactions\n   - Enables coherent multi-turn dialogues\n\n2. **Runs**\n   - Processes messages in a thread\n   - Executes assistant\'s instructions\n   - Provides status updates during processing\n\n3. **Messages**\n   - Stores both user and assistant messages\n   - Maintains chronological order\n   - Supports rich text content\n\n### Best Practices\n\n1. **Error Handling**\n   - Implement proper error handling for API calls\n   - Set appropriate timeouts for long-running operations\n   - Provide user feedback during processing\n\n2. **Rate Limiting**\n   - Monitor API usage\n   - Implement retry logic with exponential backoff\n   - Cache responses when appropriate\n\n3. **Context Management**\n   - Store thread IDs for continuing conversations\n   - Clean up old threads periodically\n   - Maintain conversation history in DynamoDB\n\n4. **Security**\n   - Never expose your OpenAI API key\n   - Validate user input\n   - Implement request throttling\n\n### Environment Variables\nMake sure to set these environment variables in your Lambda function:\n\\`\\`\\`bash\nOPENAI_API_KEY=your_api_key_here\nOPENAI_ASSISTANT_ID=your_assistant_id_here\n\\`\\`\\`\n\n### Cost Considerations\n- Monitor API usage regularly\n- Set up usage alerts\n- Consider implementing user quotas\n- Use GPT-3.5-turbo for cost-effective testing',
      headings: [
        {
          id: "demo-video",
          text: "Demo Video",
          level: 2,
        },
        {
          id: "project-overview",
          text: "Project Overview",
          level: 2,
        },
        {
          id: "prerequisites",
          text: "Prerequisites",
          level: 2,
        },
        {
          id: "step-1-set-up-your-static-website",
          text: "Step 1: Set Up Your Static Website",
          level: 2,
        },
        {
          id: "hosting-on-s3",
          text: "Hosting on S3",
          level: 3,
        },
        {
          id: "distributing-via-cloudfront",
          text: "Distributing via CloudFront",
          level: 3,
        },
        {
          id: "step-2-implement-the-chatbot-backend",
          text: "Step 2: Implement the Chatbot Backend",
          level: 2,
        },
        {
          id: "writing-the-lambda-function",
          text: "Writing the Lambda Function",
          level: 3,
        },
        {
          id: "deploying-the-lambda-function",
          text: "Deploying the Lambda Function",
          level: 3,
        },
        {
          id: "step-3-set-up-dynamodb",
          text: "Step 3: Set Up DynamoDB",
          level: 2,
        },
        {
          id: "step-4-integrate-the-chatbot-with-your-website",
          text: "Step 4: Integrate the Chatbot with Your Website",
          level: 2,
        },
        {
          id: "adding-the-chatbot-interface",
          text: "Adding the Chatbot Interface",
          level: 3,
        },
        {
          id: "connecting-to-the-lambda-function",
          text: "Connecting to the Lambda Function",
          level: 3,
        },
        {
          id: "step-5-deploy-and-test",
          text: "Step 5: Deploy and Test",
          level: 2,
        },
        {
          id: "conclusion",
          text: "Conclusion",
          level: 2,
        },
        {
          id: "setting-up-openai-assistant",
          text: "Setting Up OpenAI Assistant",
          level: 2,
        },
        {
          id: "creating-your-assistant",
          text: "Creating Your Assistant",
          level: 3,
        },
        {
          id: "assistant-instructions-example",
          text: "Assistant Instructions Example",
          level: 3,
        },
        {
          id: "implementing-the-assistant-api",
          text: "Implementing the Assistant API",
          level: 3,
        },
        {
          id: "key-features-of-openai-assistant-api",
          text: "Key Features of OpenAI Assistant API",
          level: 3,
        },
        {
          id: "best-practices",
          text: "Best Practices",
          level: 3,
        },
        {
          id: "environment-variables",
          text: "Environment Variables",
          level: 3,
        },
        {
          id: "cost-considerations",
          text: "Cost Considerations",
          level: 3,
        },
      ],
      readingTimeMinutes: 7,
    },
  },
};
