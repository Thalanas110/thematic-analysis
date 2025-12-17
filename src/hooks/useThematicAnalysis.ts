import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { analyzeThemes } from '@/services/groqService';
import { useQueryClient } from '@tanstack/react-query';

export const useThematicAnalysis = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const analyzeDocument = async (documentId: string, fullText: string, projectId: string) => {
    setIsAnalyzing(true);

    try {
      // 1. Get themes from AI
      const themes = await analyzeThemes(fullText);

      if (themes.length === 0) {
        throw new Error("No themes were identified by the AI.");
      }

      // 2. Insert themes into database
      const themesToInsert = themes.map((theme, index) => ({
        project_id: projectId,
        name: theme.name,
        description: theme.description,
        color: `theme-${(index % 8) + 1}`, // Cycle through 8 theme colors
      }));

      const { error } = await supabase
        .from('themes')
        .insert(themesToInsert);

      if (error) throw error;

      toast({
        title: 'Analysis Complete',
        description: `Found and saved ${themes.length} themes.`,
      });

      return { success: true, themes_count: themes.length };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to analyze document';
      toast({
        title: 'Analysis Error',
        description: errorMessage,
        variant: 'destructive',
      });
      throw error;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return { analyzeDocument, isAnalyzing };
};
