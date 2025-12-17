-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- Create profiles table
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    email TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create projects table
CREATE TABLE public.projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create documents table
CREATE TABLE public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    title TEXT NOT NULL,
    full_text TEXT,
    file_path TEXT,
    char_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create themes table
CREATE TABLE public.themes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    parent_id UUID REFERENCES public.themes(id) ON DELETE SET NULL,
    color TEXT DEFAULT '#3B82F6',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create codes table
CREATE TABLE public.codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE NOT NULL,
    theme_id UUID REFERENCES public.themes(id) ON DELETE CASCADE NOT NULL,
    start_char INTEGER NOT NULL,
    end_char INTEGER NOT NULL,
    quote_text TEXT NOT NULL,
    ai_confidence NUMERIC(3,2) DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codes ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to get user_id from project
CREATE OR REPLACE FUNCTION public.get_project_user_id(_project_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT user_id FROM public.projects WHERE id = _project_id
$$;

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for projects
CREATE POLICY "Users can view their own projects"
ON public.projects FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all projects"
ON public.projects FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create their own projects"
ON public.projects FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own projects"
ON public.projects FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can delete their own projects"
ON public.projects FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- RLS Policies for documents
CREATE POLICY "Users can view documents of their projects"
ON public.documents FOR SELECT
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Admins can view all documents"
ON public.documents FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create documents in their projects"
ON public.documents FOR INSERT
TO authenticated
WITH CHECK (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Users can update documents in their projects"
ON public.documents FOR UPDATE
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Users can delete documents in their projects"
ON public.documents FOR DELETE
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

-- RLS Policies for themes
CREATE POLICY "Users can view themes of their projects"
ON public.themes FOR SELECT
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Admins can view all themes"
ON public.themes FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create themes in their projects"
ON public.themes FOR INSERT
TO authenticated
WITH CHECK (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Users can update themes in their projects"
ON public.themes FOR UPDATE
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

CREATE POLICY "Users can delete themes in their projects"
ON public.themes FOR DELETE
TO authenticated
USING (public.get_project_user_id(project_id) = auth.uid());

-- RLS Policies for codes (via document -> project ownership)
CREATE OR REPLACE FUNCTION public.get_document_project_user_id(_document_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id 
  FROM public.documents d
  JOIN public.projects p ON d.project_id = p.id
  WHERE d.id = _document_id
$$;

CREATE POLICY "Users can view codes of their documents"
ON public.codes FOR SELECT
TO authenticated
USING (public.get_document_project_user_id(document_id) = auth.uid());

CREATE POLICY "Admins can view all codes"
ON public.codes FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create codes in their documents"
ON public.codes FOR INSERT
TO authenticated
WITH CHECK (public.get_document_project_user_id(document_id) = auth.uid());

CREATE POLICY "Users can update codes in their documents"
ON public.codes FOR UPDATE
TO authenticated
USING (public.get_document_project_user_id(document_id) = auth.uid());

CREATE POLICY "Users can delete codes in their documents"
ON public.codes FOR DELETE
TO authenticated
USING (public.get_document_project_user_id(document_id) = auth.uid());

-- Trigger to auto-create profile and assign admin role for specific email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Create profile
  INSERT INTO public.profiles (user_id, email)
  VALUES (NEW.id, NEW.email);
  
  -- Assign admin role if email matches
  IF NEW.email = 'amdimate43@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'user');
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();