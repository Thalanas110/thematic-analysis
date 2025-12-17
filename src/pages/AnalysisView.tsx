import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useThematicAnalysis } from '@/hooks/useThematicAnalysis';
import {
  FileText,
  Plus,
  Upload,
  Tags,
  MoreVertical,
  Edit2,
  Trash2,
  Merge,
  Split,
  GripVertical,
  ArrowLeft,
  FileUp,
  Sparkles,
  BarChart3,
  Loader2,
  Wand2,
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
  { bg: 'bg-theme-1/20', text: 'text-theme-1', border: 'border-theme-1/30', highlight: 'bg-theme-1/30' },
  { bg: 'bg-theme-2/20', text: 'text-theme-2', border: 'border-theme-2/30', highlight: 'bg-theme-2/30' },
  { bg: 'bg-theme-3/20', text: 'text-theme-3', border: 'border-theme-3/30', highlight: 'bg-theme-3/30' },
  { bg: 'bg-theme-4/20', text: 'text-theme-4', border: 'border-theme-4/30', highlight: 'bg-theme-4/30' },
  { bg: 'bg-theme-5/20', text: 'text-theme-5', border: 'border-theme-5/30', highlight: 'bg-theme-5/30' },
  { bg: 'bg-theme-6/20', text: 'text-theme-6', border: 'border-theme-6/30', highlight: 'bg-theme-6/30' },
  { bg: 'bg-theme-7/20', text: 'text-theme-7', border: 'border-theme-7/30', highlight: 'bg-theme-7/30' },
  { bg: 'bg-theme-8/20', text: 'text-theme-8', border: 'border-theme-8/30', highlight: 'bg-theme-8/30' },
];

export default function AnalysisView() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { analyzeDocument, isAnalyzing } = useThematicAnalysis();

  const [project, setProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [codes, setCodes] = useState<Code[]>([]);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [selectedText, setSelectedText] = useState<{ text: string; start: number; end: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [newThemeName, setNewThemeName] = useState('');
  const [newThemeDescription, setNewThemeDescription] = useState('');
  const [selectedThemeForCode, setSelectedThemeForCode] = useState<string>('');

  const fetchProjectData = useCallback(async () => {
    if (!projectId || !user) return;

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
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      
      setDocuments(docsData || []);
      if (docsData && docsData.length > 0 && !selectedDocument) {
        setSelectedDocument(docsData[0]);
      }

      // Fetch themes
      const { data: themesData } = await supabase
        .from('themes')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });
      
      setThemes(themesData || []);

      // Fetch codes for all documents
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
        title: 'Error loading project',
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  }, [projectId, user, navigate, toast, selectedDocument]);

  useEffect(() => {
    fetchProjectData();
  }, [projectId, user]);

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selectedDocument) return;

    const text = selection.toString().trim();
    if (!text) return;

    const container = document.getElementById('document-text-content');
    if (!container) return;

    const range = selection.getRangeAt(0);
    const preCaretRange = range.cloneRange();
    preCaretRange.selectNodeContents(container);
    preCaretRange.setEnd(range.startContainer, range.startOffset);
    const start = preCaretRange.toString().length;
    const end = start + text.length;

    setSelectedText({ text, start, end });
    setIsCodeOpen(true);
  };

  const handleAddDocument = async () => {
    if (!newDocTitle.trim() || !newDocContent.trim()) {
      toast({
        variant: 'destructive',
        title: 'Missing information',
        description: 'Please provide both a title and content.',
      });
      return;
    }

    try {
      setIsSaving(true);

      const { data, error } = await supabase
        .from('documents')
        .insert({
          project_id: projectId!,
          title: newDocTitle.trim(),
          full_text: newDocContent.trim(),
          char_count: newDocContent.trim().length,
        })
        .select()
        .single();

      if (error) throw error;

      setDocuments([...documents, data]);
      setSelectedDocument(data);
      setNewDocTitle('');
      setNewDocContent('');
      setIsUploadOpen(false);

      toast({
        title: 'Document added',
        description: `"${data.title}" has been added to the project.`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error adding document',
        description: error.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddTheme = async () => {
    if (!newThemeName.trim()) {
      toast({
        variant: 'destructive',
        title: 'Theme name required',
        description: 'Please provide a name for the theme.',
      });
      return;
    }

    try {
      setIsSaving(true);

      const colorIndex = themes.length % THEME_COLORS.length;
      const { data, error } = await supabase
        .from('themes')
        .insert({
          project_id: projectId!,
          name: newThemeName.trim(),
          description: newThemeDescription.trim() || null,
          color: `theme-${colorIndex + 1}`,
        })
        .select()
        .single();

      if (error) throw error;

      setThemes([...themes, data]);
      setNewThemeName('');
      setNewThemeDescription('');
      setIsThemeOpen(false);

      toast({
        title: 'Theme created',
        description: `"${data.name}" has been added.`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error creating theme',
        description: error.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignCode = async () => {
    if (!selectedText || !selectedThemeForCode || !selectedDocument) return;

    try {
      setIsSaving(true);

      const { data, error } = await supabase
        .from('codes')
        .insert({
          document_id: selectedDocument.id,
          theme_id: selectedThemeForCode,
          start_char: selectedText.start,
          end_char: selectedText.end,
          quote_text: selectedText.text,
        })
        .select()
        .single();

      if (error) throw error;

      setCodes([...codes, data]);
      setSelectedText(null);
      setSelectedThemeForCode('');
      setIsCodeOpen(false);

      const theme = themes.find(t => t.id === selectedThemeForCode);
      toast({
        title: 'Code assigned',
        description: `Text assigned to "${theme?.name}".`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error assigning code',
        description: error.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTheme = async (themeId: string) => {
    try {
      const { error } = await supabase.from('themes').delete().eq('id', themeId);
      if (error) throw error;

      setThemes(themes.filter(t => t.id !== themeId));
      setCodes(codes.filter(c => c.theme_id !== themeId));

      toast({
        title: 'Theme deleted',
        description: 'Theme and associated codes have been removed.',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error deleting theme',
        description: error.message,
      });
    }
  };

  const handleAIAnalysis = async () => {
    if (!selectedDocument || !selectedDocument.full_text) {
      toast({
        variant: 'destructive',
        title: 'No document selected',
        description: 'Please select a document with content to analyze.',
      });
      return;
    }

    const result = await analyzeDocument(
      selectedDocument.id,
      selectedDocument.full_text,
      projectId!
    );

    if (result) {
      // Refresh data after AI analysis
      fetchProjectData();
    }
  };

  const getThemeColorIndex = (theme: Theme): number => {
    const match = theme.color?.match(/theme-(\d+)/);
    return match ? parseInt(match[1]) - 1 : themes.indexOf(theme) % THEME_COLORS.length;
  };

  const getHighlightedText = () => {
    if (!selectedDocument || !selectedDocument.full_text) return null;

    const documentCodes = codes.filter(c => c.document_id === selectedDocument.id);
    const text = selectedDocument.full_text;
    
    if (documentCodes.length === 0) {
      return <span>{text}</span>;
    }

    const sortedCodes = [...documentCodes].sort((a, b) => a.start_char - b.start_char);
    const elements: JSX.Element[] = [];
    let lastEnd = 0;

    sortedCodes.forEach((code, index) => {
      if (code.start_char > lastEnd) {
        elements.push(
          <span key={`text-${index}`}>
            {text.slice(lastEnd, code.start_char)}
          </span>
        );
      }

      const theme = themes.find(t => t.id === code.theme_id);
      const colorIndex = theme ? getThemeColorIndex(theme) : 0;
      const colors = THEME_COLORS[colorIndex];
      
      elements.push(
        <span
          key={`code-${code.id}`}
          className={`${colors.highlight} theme-highlight rounded px-0.5`}
          title={theme?.name}
        >
          {text.slice(code.start_char, code.end_char)}
        </span>
      );

      lastEnd = code.end_char;
    });

    if (lastEnd < text.length) {
      elements.push(
        <span key="text-end">
          {text.slice(lastEnd)}
        </span>
      );
    }

    return <>{elements}</>;
  };

  const getThemeCodeCount = (themeId: string) => {
    return codes.filter(c => c.theme_id === themeId).length;
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="h-[calc(100vh-4rem)] flex items-center justify-center">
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
      <div className="h-[calc(100vh-4rem)] flex flex-col">
        {/* Project Header */}
        <div className="border-b border-border bg-card px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate('/dashboard')}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-xl font-semibold">{project.name}</h1>
                <p className="text-sm text-muted-foreground">
                  {documents.length} documents · {themes.length} themes · {codes.length} codes
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleAIAnalysis}
                disabled={isAnalyzing || !selectedDocument}
              >
                {isAnalyzing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-2 h-4 w-4" />
                )}
                AI Analyze
              </Button>
              <Button variant="outline" onClick={() => navigate(`/project/${projectId}/report`)}>
                <BarChart3 className="mr-2 h-4 w-4" />
                View Report
              </Button>
            </div>
          </div>
        </div>

        {/* Three Column Layout */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Documents */}
          <div className="w-64 border-r border-border flex flex-col bg-card">
            <div className="panel-header">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Documents
              </h2>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsUploadOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {documents.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <FileUp className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">No documents yet</p>
                    <Button
                      variant="link"
                      size="sm"
                      className="mt-2"
                      onClick={() => setIsUploadOpen(true)}
                    >
                      Add your first document
                    </Button>
                  </div>
                ) : (
                  documents.map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => setSelectedDocument(doc)}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                        selectedDocument?.id === doc.id
                          ? 'bg-primary/10 text-primary'
                          : 'hover:bg-secondary'
                      }`}
                    >
                      <p className="font-medium text-sm truncate">{doc.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {(doc.char_count || 0).toLocaleString()} chars
                      </p>
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Center Panel - Document Text */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="panel-header border-b border-border bg-card">
              <h2 className="font-semibold text-sm">
                {selectedDocument ? selectedDocument.title : 'Select a document'}
              </h2>
              {selectedDocument && (
                <Badge variant="secondary" className="text-xs">
                  Select text to code
                </Badge>
              )}
            </div>
            <ScrollArea className="flex-1 bg-background">
              <div className="p-6">
                {selectedDocument ? (
                  <div
                    id="document-text-content"
                    className="font-document text-base leading-relaxed whitespace-pre-wrap"
                    onMouseUp={handleTextSelection}
                  >
                    {getHighlightedText()}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <FileText className="h-12 w-12 mb-4" />
                    <p>Select a document to begin analysis</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right Panel - Themes */}
          <div className="w-72 border-l border-border flex flex-col bg-card">
            <div className="panel-header">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <Tags className="h-4 w-4" />
                Themes
              </h2>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsThemeOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {themes.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <Sparkles className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">No themes yet</p>
                    <Button
                      variant="link"
                      size="sm"
                      className="mt-2"
                      onClick={() => setIsThemeOpen(true)}
                    >
                      Create your first theme
                    </Button>
                  </div>
                ) : (
                  themes.map((theme) => {
                    const colorIndex = getThemeColorIndex(theme);
                    const colors = THEME_COLORS[colorIndex];
                    return (
                      <div
                        key={theme.id}
                        className={`px-3 py-2 rounded-lg border ${colors.bg} ${colors.text} ${colors.border} group`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <GripVertical className="h-4 w-4 opacity-50 cursor-grab" />
                            <span className="font-medium text-sm truncate">{theme.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Badge variant="secondary" className="text-xs">
                              {getThemeCodeCount(theme.id)}
                            </Badge>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
                                  <MoreVertical className="h-3 w-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>
                                  <Edit2 className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Merge className="mr-2 h-4 w-4" />
                                  Merge
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Split className="mr-2 h-4 w-4" />
                                  Split
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => handleDeleteTheme(theme.id)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                        {theme.description && (
                          <p className="text-xs opacity-70 mt-1 ml-6 line-clamp-2">
                            {theme.description}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      {/* Upload Document Dialog */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Document</DialogTitle>
            <DialogDescription>
              Add a new document to analyze. Paste or type your text content.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="doc-title">Document Title</Label>
              <Input
                id="doc-title"
                placeholder="e.g., Interview #1 - John Doe"
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-content">Content</Label>
              <Textarea
                id="doc-content"
                placeholder="Paste or type your document content here..."
                value={newDocContent}
                onChange={(e) => setNewDocContent(e.target.value)}
                rows={10}
                className="font-document"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddDocument} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Upload className="mr-2 h-4 w-4" />
              Add Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Theme Dialog */}
      <Dialog open={isThemeOpen} onOpenChange={setIsThemeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Theme</DialogTitle>
            <DialogDescription>
              Define a new theme for organizing your codes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="theme-name">Theme Name</Label>
              <Input
                id="theme-name"
                placeholder="e.g., Work-Life Balance"
                value={newThemeName}
                onChange={(e) => setNewThemeName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="theme-description">Description (optional)</Label>
              <Textarea
                id="theme-description"
                placeholder="Brief description of what this theme represents..."
                value={newThemeDescription}
                onChange={(e) => setNewThemeDescription(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsThemeOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddTheme} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Theme
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Code Dialog */}
      <Dialog open={isCodeOpen} onOpenChange={setIsCodeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign to Theme</DialogTitle>
            <DialogDescription>
              Select a theme to assign this text segment to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedText && (
              <div className="p-3 rounded-lg bg-secondary/50 border border-border">
                <p className="text-sm font-medium mb-1">Selected Text:</p>
                <p className="text-sm font-document line-clamp-3">"{selectedText.text}"</p>
              </div>
            )}
            <div className="space-y-2">
              <Label>Select Theme</Label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {themes.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No themes available. Create a theme first.
                  </p>
                ) : (
                  themes.map((theme) => {
                    const colorIndex = getThemeColorIndex(theme);
                    const colors = THEME_COLORS[colorIndex];
                    return (
                      <button
                        key={theme.id}
                        onClick={() => setSelectedThemeForCode(theme.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                          selectedThemeForCode === theme.id
                            ? `${colors.bg} ${colors.text} ${colors.border}`
                            : 'border-border hover:bg-secondary'
                        }`}
                      >
                        <p className="font-medium text-sm">{theme.name}</p>
                        {theme.description && (
                          <p className="text-xs text-muted-foreground truncate">
                            {theme.description}
                          </p>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCodeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAssignCode}
              disabled={!selectedThemeForCode || themes.length === 0 || isSaving}
            >
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Assign Code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
