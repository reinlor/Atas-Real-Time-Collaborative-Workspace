import { apiRequest } from "@/lib/apiClient";
import type {
  GenerateAssistantRequest,
  GenerateAssistantResponse,
} from "../types/assistant.types";
export const assistantApi = {
  generate: (input: GenerateAssistantRequest) =>
    apiRequest<GenerateAssistantResponse, GenerateAssistantRequest>(
      "/api/ai/generate",
      { method: "POST", body: input },
    ),
};
