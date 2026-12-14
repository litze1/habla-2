// Tutor Hook
import { useCallback, useState } from 'react';
import { tutorService } from '../services/tutor';
import type { TutorResponse, CEFRLevel } from '../types';

interface UseTutorReturn {
  tutor: {
    sendMessage: (text: string, sessionId?: string) => Promise<TutorResponse>;
    startLevelTest: () => Promise<TutorResponse>;
    estimateLevel: (history: string, turns: number) => Promise<{ estimatedLevel: CEFRLevel; confidence: number; justification: string }>;
    generateSessionSummary: (messages: any[], profile: any) => Promise<string>;
  };
  sendMessage: (text: string, sessionId?: string) => Promise<TutorResponse>;
  isLoading: boolean;
  error: string | null;
}

export function useTutor(): UseTutorReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(async (text: string, sessionId?: string): Promise<TutorResponse> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await tutorService.sendMessage(text, sessionId);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const startLevelTest = useCallback(async (): Promise<TutorResponse> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await tutorService.startLevelTest();
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const estimateLevel = useCallback(async (history: string, turns: number): Promise<{ estimatedLevel: CEFRLevel; confidence: number; justification: string }> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await tutorService.estimateLevel(history, turns);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const generateSessionSummary = useCallback(async (messages: any[], profile: any): Promise<string> => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await tutorService.generateSessionSummary(messages, profile);
      return response;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    tutor: {
      sendMessage,
      startLevelTest,
      estimateLevel,
      generateSessionSummary,
    },
    sendMessage,
    isLoading,
    error,
  };
}