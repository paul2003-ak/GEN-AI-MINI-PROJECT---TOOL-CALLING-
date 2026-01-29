import groq from "groq-sdk";
import dotenv from "dotenv";
import { response } from "express";
dotenv.config();
import { tavily } from "@tavily/core";
import readline from 'node:readline/promises';

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

const client = new groq({
  apiKey: process.env.GROQ_API_KEY,
});

const ToolCalling = async () => {
  const message = [
    {
      role: "system",
      content: `You are a smart personal assistant who answer the asked questions.
          You have access to following tools:
          1. webSearch({query:string})// use this tool to search the letest information from internet.
          current date: ${new Date().toDateString()}
          current time: ${new Date().toLocaleTimeString()}
          `,
    },
    // {
    //   role: "user",
    //   content: "when was Iphone 16 launched?",
    // },
  ];

  const rl = readline.createInterface({
    input: process.stdin,//--> this for take user input from terminal
    output: process.stdout,//--> this for show output in terminal
  });


  try {
    while(true){//---> this is the OUTER LOOP for continue the chat
    const userInput = await rl.question("User: ");//--> take user input from terminal
    //If user type Bye then break the loop
    if(userInput.toLowerCase() === 'bye'){
      console.log("Assistant: Goodbye!");
      break;
    }
    message.push({ role: "user", content: userInput });

      while (true) {
      ////---> this is the LOOP

      const response = await client.chat.completions.create({
        model: "openai/gpt-oss-20b",
        temperature: 0, //for more focused lower tempareture
        messages: message,

        tools: [
          {
            type: "function", //bcz we call a function
            function: {
              name: "WebSearch", // put any name
              description:
                "Search the letest information and realtime data on the internet", //**very important
              parameters: {
                type: "object",
                properties: {
                  query: {
                    type: "string",
                    description: "The search query to perform search on",
                  },
                },
                required: ["query"],
              },
            },
          },
        ],

        tool_choice: "auto", // Auto means LLM will take diccision , dows he need to call tool calling or not .
      });

      //After completion push the the "assistant message" into message veriable for tore a history..
      message.push(response.choices[0].message);

      //1st check does LLM needs for tool calling or not ...
      const toolcalls = response.choices[0].message.tool_calls;

      if (!toolcalls) {
        //if no message is came for tool call
        console.log(`Assistant: ${response.choices[0].message.content.replace(/\*\*/g, "")}`);//---> we show the final answer from LLM
        break; //--> we break the LOOP when it not need for tool calling.....
      }

      for (const tool of toolcalls) {
        // if it is yes..
        const funcName = tool.function.name;
        const args = JSON.parse(tool.function.arguments); //convert into object

        if (funcName == "WebSearch") {
          const Toolresult = await webSearch(args); // call the tool

          //Again we store the recived message from tool
          message.push({
            tool_call_id: tool.id,
            content: Toolresult,
            role: "tool",
          });
        }
      }
    }
    }

    rl.close();//---> After the chat is done we close the readline interface

    // console.log(response.choices[0].message.content);
    // console.log(JSON.stringify(response.choices[0].message, null, 2));

    //Again send (the recievied message from Tool) to LLM
    // const Secondresponse = await client.chat.completions.create({
    //   model: "openai/gpt-oss-20b",
    //   temperature: 0,
    //   messages: message,//now the every message are stored already..

    //   tools: [
    //     {
    //       type: "function",//bcz we call a function
    //       function: {
    //         name: "WebSearch",// put any name
    //         description: "Search the letest information and realtime data on the internet",//**very important
    //         parameters: {
    //           type: "object",
    //           properties: {
    //             query: {
    //               type: "string",
    //               description: "The search query to perform search on",
    //             },
    //           },
    //           required: ["query"],
    //         },
    //       },
    //     },
    //   ],
    //   tool_choice:'auto'
    // });

    // console.log(Secondresponse.choices[0].message.content)

    //** WE DONT NOT KNOW HOW MANY TIME LLM NEED TOOL CALLING SO WE DO LOOPING  */
  } catch (error) {
    console.log(error);
  }
};

ToolCalling();

const webSearch = async ({ query }) => {
  console.log("calling with Search...")
  const response = await tvly.search(query);

  const finalresult = response.results.map((item) => item.content).join("\n\n"); //store as array of string mean-->finalresult:string[]
  //convert the full array string into single string

  return finalresult;
};
