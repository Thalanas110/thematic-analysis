export type UserRole = 'admin' | 'user';

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  document_count?: number;
  theme_count?: number;
  code_count?: number;
}

export interface Document {
  id: string;
  project_id: string;
  title: string;
  full_text: string;
  file_path?: string;
  char_count: number;
  created_at: string;
}

export interface Theme {
  id: string;
  project_id: string;
  name: string;
  description?: string;
  parent_id?: string | null;
  color_index: number;
  created_at: string;
  children?: Theme[];
  code_count?: number;
}

export interface Code {
  id: string;
  document_id: string;
  theme_id: string;
  start_char: number;
  end_char: number;
  quote_text: string;
  ai_confidence?: number;
  created_at: string;
  theme?: Theme;
  document?: Document;
}

export interface AIAnalysisResult {
  themes_found: {
    name: string;
    definition: string;
    segments: {
      quote_text: string;
      start_char: number;
      end_char: number;
      confidence: number;
    }[];
  }[];
}

export interface SystemStats {
  total_users: number;
  total_projects: number;
  total_documents: number;
  total_codes: number;
}

export interface ActivityLog {
  id: string;
  project_name: string;
  user_email: string;
  created_at: string;
}
