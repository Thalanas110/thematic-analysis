import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft,
  Download,
  FileText,
  Tags,
  Quote,
  BarChart3,
  Loader2,
} from 'lucide-react';

interface Project {
  id: string;
  name: string;
  user_id: string;
  created_at: string;
}

interface Document {
  id: string;
  project_id: string;
  title: string;
  full_text: string | null;
  char_count: number | null;
  created_at: string;
}

interface Theme {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  color: string | null;
  parent_id: string | null;
  created_at: string;
}

interface Code {
  id: string;
  document_id: string;
  theme_id: string;
  start_char: number;
  end_char: number;
  quote_text: string;
  ai_confidence: number | null;
  created_at: string;
}

const THEME_COLORS = [
  'bg-theme-1/20 text-theme-1 border-theme-1/30',
  'bg-theme-2/20 text-theme-2 border-theme-2/30',
  'bg-theme-3/20 text-theme-3 border-theme-3/30',
  'bg-theme-4/20 text-theme-4 border-theme-4/30',
  'bg-theme-5/20 text-theme-5 border-theme-5/30',
  'bg-theme-6/20 text-theme-6 border-theme-6/30',
  'bg-theme-7/20 text-theme-7 border-theme-7/30',
  'bg-theme-8/20 text-theme-8 border-theme-8/30',
];

export default function ReportView() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [codes, setCodes] = useState<Code[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!projectId || !user) return;

    const fetchData = async () => {
      try {
        setIsLoading(true);

        // Fetch project
        const { data: projectData, error: projectError } = await supabase
          .from('projects')
          .select('*')
          .eq('id', projectId)
          .single();

        if (projectError || !projectData) {
          navigate('/dashboard');
          return;
        }
        setProject(projectData);

        // Fetch documents
        const { data: docsData } = await supabase
          .from('documents')
          .select('*')
          .eq('project_id', projectId);
        setDocuments(docsData || []);

        // Fetch themes
        const { data: themesData } = await supabase
          .from('themes')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true });
        setThemes(themesData || []);

        // Fetch codes
        if (docsData && docsData.length > 0) {
          const docIds = docsData.map(d => d.id);
          const { data: codesData } = await supabase
            .from('codes')
            .select('*')
            .in('document_id', docIds);
          setCodes(codesData || []);
        }
      } catch (error: any) {
        toast({
          variant: 'destructive',
          title: 'Error loading data',
          description: error.message,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [projectId, user, navigate, toast]);

  const getThemeCodes = (themeId: string) => {
    return codes.filter(c => c.theme_id === themeId);
  };

  const getDocumentTitle = (documentId: string) => {
    const doc = documents.find(d => d.id === documentId);
    return doc?.title || 'Unknown Document';
  };

  const getThemeColorIndex = (theme: Theme): number => {
    const match = theme.color?.match(/theme-(\d+)/);
    return match ? parseInt(match[1]) - 1 : themes.indexOf(theme) % THEME_COLORS.length;
  };

  const handleExportCSV = () => {
    const headers = ['Theme Name', 'Sub-Theme Name', 'Source Document Title', 'Quote Text', 'AI Confidence'];
    const rows: string[][] = [];

    themes.forEach(theme => {
      const themeCodes = getThemeCodes(theme.id);
      themeCodes.forEach(code => {
        rows.push([
          theme.name,
          '', // Sub-theme placeholder
          getDocumentTitle(code.document_id),
          `"${code.quote_text.replace(/"/g, '""')}"`,
          code.ai_confidence?.toString() || 'N/A',
        ]);
      });
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${project?.name || 'report'}_themes_export.csv`;
    link.click();
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="container py-8 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!project) {
    return null;
  }

  return (
    <AppLayout>
      <div className="container py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(`/project/${projectId}/analysis`)}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">{project.name} - Report</h1>
              <p className="text-muted-foreground">
                Review themes and export your analysis
              </p>
            </div>
          </div>
          <Button onClick={handleExportCSV} disabled={codes.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <Card className="border-border/50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{documents.length}</p>
                  <p className="text-sm text-muted-foreground">Documents</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
                  <Tags className="h-6 w-6 text-accent" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{themes.length}</p>
                  <p className="text-sm text-muted-foreground">Themes</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-success/10 flex items-center justify-center">
                  <Quote className="h-6 w-6 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{codes.length}</p>
                  <p className="text-sm text-muted-foreground">Codes</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Themes Report */}
        <Card className="border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Themes Overview
            </CardTitle>
            <CardDescription>
              Review all themes with their definitions and associated quotes
            </CardDescription>
          </CardHeader>
          <CardContent>
            {themes.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Tags className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No themes have been created yet.</p>
                <Button
                  variant="link"
                  onClick={() => navigate(`/project/${projectId}/analysis`)}
                >
                  Go to Analysis View
                </Button>
              </div>
            ) : (
              <Accordion type="multiple" className="space-y-2">
                {themes.map((theme) => {
                  const themeCodes = getThemeCodes(theme.id);
                  const colorIndex = getThemeColorIndex(theme);
                  return (
                    <AccordionItem
                      key={theme.id}
                      value={theme.id}
                      className={`border rounded-lg px-4 ${THEME_COLORS[colorIndex]}`}
                    >
                      <AccordionTrigger className="hover:no-underline py-4">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">{theme.name}</span>
                          <Badge variant="secondary" className="font-normal">
                            {themeCodes.length} quotes
                          </Badge>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-4">
                        {theme.description && (
                          <p className="text-sm mb-4 opacity-80">
                            {theme.description}
                          </p>
                        )}
                        {themeCodes.length === 0 ? (
                          <p className="text-sm text-muted-foreground italic">
                            No quotes assigned to this theme yet.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {themeCodes.map((code) => (
                              <div
                                key={code.id}
                                className="p-3 rounded-lg bg-background/50 border border-border/50"
                              >
                                <p className="text-sm font-document mb-2">
                                  "{code.quote_text}"
                                </p>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <FileText className="h-3 w-3" />
                                    {getDocumentTitle(code.document_id)}
                                  </span>
                                  {code.ai_confidence && (
                                    <Badge variant="outline" className="text-xs">
                                      AI: {(code.ai_confidence * 100).toFixed(0)}%
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
