import { useState } from 'react';
import { sampleInterview } from '../data/sampleInterview';
import { analyzeThemes } from '../services/groqService';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { ScrollArea } from './ui/scroll-area';

export const TestAnalysis = () => {
    const [result, setResult] = useState<string>('');
    const [loading, setLoading] = useState(false);

    const handleAnalyze = async () => {
        setLoading(true);
        try {
            const themes = await analyzeThemes(sampleInterview);
            setResult(themes);
        } catch (error) {
            setResult('Error analyzing themes. Check console for details.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="h-[600px] flex flex-col">
                <CardHeader>
                    <CardTitle>Interview Transcript</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 min-h-0">
                    <ScrollArea className="h-full pr-4">
                        <pre className="whitespace-pre-wrap font-sans text-sm">
                            {sampleInterview}
                        </pre>
                    </ScrollArea>
                </CardContent>
            </Card>

            <Card className="h-[600px] flex flex-col">
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Analysis Results</CardTitle>
                    <Button onClick={handleAnalyze} disabled={loading}>
                        {loading ? 'Analyzing...' : 'Run Analysis'}
                    </Button>
                </CardHeader>
                <CardContent className="flex-1 min-h-0">
                    <ScrollArea className="h-full pr-4">
                        {result ? (
                            <div className="prose dark:prose-invert">
                                <pre className="whitespace-pre-wrap font-sans text-sm">{result}</pre>
                            </div>
                        ) : (
                            <div className="text-muted-foreground flex items-center justify-center h-full">
                                Click "Run Analysis" to start
                            </div>
                        )}
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
};
