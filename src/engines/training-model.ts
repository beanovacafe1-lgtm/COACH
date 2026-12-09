import {createOpenAI} from '@ai-sdk/openai'

export function trainingModel({geminiOnly=false}:{geminiOnly?:boolean} = {}) {
  const geminiKey=process.env.GEMINI_API_KEY?.trim()
  if(geminiKey) {
    const google=createOpenAI({
      name:'gemini',
      apiKey:geminiKey,
      baseURL:'https://generativelanguage.googleapis.com/v1beta/openai/',
    })
    return google.chat(process.env.GEMINI_WORKOUT_MODEL?.trim() || 'gemini-3.8-flash')
  }
  if(geminiOnly) return null
  const openAIKey=process.env.OPENAI_API_KEY?.trim()
  if(openAIKey) return createOpenAI({apiKey:openAIKey})(process.env.OPENAI_WORKOUT_MODEL || 'gpt-4.1-mini')
  return null
}
