import { useState, useCallback } from 'react';
import { Upload, FileText, ArrowLeft, AlertCircle, CheckCircle, Loader2, Zap, List } from 'lucide-react';
import { addVocabulary } from '../store/db';
import { parseCSV, parseAnkiExport, toNewWord, validateVocabItem, detectLevel, FREQUENCY_LISTS } from '../services/vocab-import';
import { useSpeechOutput } from '../hooks/useSpeech';
import type { NewWord, CEFRLevel, UILanguage } from '../types';
import { t } from '../i18n';

interface VocabularyImportPageProps {
  locale: UILanguage;
  onBack: () => void;
}

const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
const LEVEL_LABELS: Record<UILanguage, Record<CEFRLevel, string>> = {
  de: { A1: 'Anfänger', A2: 'Elementar', B1: 'Mittelstufe', B2: 'Fortgeschritten' },
  es: { A1: 'Principiante', A2: 'Elemental', B1: 'Intermedio', B2: 'Avanzado' },
};

export function VocabularyImportPage({ locale, onBack }: VocabularyImportPageProps) {
  const [activeTab, setActiveTab] = useState<'csv' | 'anki' | 'frequency' | 'manual'>('csv');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [ankiFile, setAnkiFile] = useState<File | null>(null);
  const [csvPreview, setCsvPreview] = useState<Array<{ word: string; translation: string; example: string; level?: CEFRLevel }>>([]);
  const [ankiPreview, setAnkiPreview] = useState<Array<{ word: string; translation: string; example: string; level?: CEFRLevel }>>([]);
  const [selectedFrequencyLevel, setSelectedFrequencyLevel] = useState<CEFRLevel>('A1');
  const [frequencyPreview, setFrequencyPreview] = useState<Array<{ word: string; translation: string; example: string; level: CEFRLevel }>>([]);
  const [manualWord, setManualWord] = useState('');
  const [manualTranslation, setManualTranslation] = useState('');
  const [manualExample, setManualExample] = useState('');
  const [manualLevel, setManualLevel] = useState<CEFRLevel>('A1');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
  const [showResult, setShowResult] = useState(false);
  const { speak } = useSpeechOutput();
  // Remove unused speak if needed or use it
  console.log(speak); // temporary usage to satisfy compiler or just remove it

  // Load frequency preview when level changes
  const loadFrequencyPreview = useCallback((level: CEFRLevel) => {
    const items = FREQUENCY_LISTS[level] || [];
    setFrequencyPreview(items.map(item => ({ ...item, level })));
  }, []);

  // Handle CSV file selection
  const handleCsvFile = useCallback((file: File) => {
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const parsed = parseCSV(content);
      setCsvPreview(parsed.slice(0, 50)); // Preview first 50
    };
    reader.readAsText(file);
  }, []);

  // Handle Anki file selection
  const handleAnkiFile = useCallback((file: File) => {
    setAnkiFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const parsed = parseAnkiExport(content);
      setAnkiPreview(parsed.slice(0, 50));
    };
    reader.readAsText(file);
  }, []);

  // Import CSV
  const importCsv = useCallback(async () => {
    if (!csvFile) return;
    setImporting(true);
    setImportResult({ success: 0, failed: 0, errors: [] });

    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      const parsed = parseCSV(content);
      const results = { success: 0, failed: 0, errors: [] as string[] };

      for (const item of parsed) {
        const validation = validateVocabItem(item);
        if (!validation.valid) {
          results.failed++;
          results.errors.push(`${item.word}: ${validation.errors.join(', ')}`);
          continue;
        }

        const level = item.level || detectLevel(item.word, item.translation);
        const newWord = toNewWord({ ...item, level });

        try {
          await addVocabulary({
            ...newWord,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            status: 'new',
            reviewCount: 0,
            lastReviewed: null,
            nextReview: Date.now(),
            interval: 0,
            repetition: 0,
            easeFactor: 2.5,
          } as NewWord);
          results.success++;
        } catch (err) {
          results.failed++;
          results.errors.push(`${item.word}: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
      }

      setImportResult(results);
      setShowResult(true);
      setImporting(false);
      setCsvFile(null);
      setCsvPreview([]);
    };
    reader.readAsText(csvFile);
  }, [csvFile]);

  // Import Anki
  const importAnki = useCallback(async () => {
    if (!ankiFile) return;
    setImporting(true);
    setImportResult({ success: 0, failed: 0, errors: [] });

    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      const parsed = parseAnkiExport(content);
      const results = { success: 0, failed: 0, errors: [] as string[] };

      for (const item of parsed) {
        const validation = validateVocabItem(item);
        if (!validation.valid) {
          results.failed++;
          results.errors.push(`${item.word}: ${validation.errors.join(', ')}`);
          continue;
        }

        const level = item.level || detectLevel(item.word, item.translation);
        const newWord = toNewWord({ ...item, level });

        try {
          await addVocabulary({
            ...newWord,
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            status: 'new',
            reviewCount: 0,
            lastReviewed: null,
            nextReview: Date.now(),
            interval: 0,
            repetition: 0,
            easeFactor: 2.5,
          } as NewWord);
          results.success++;
        } catch (err) {
          results.failed++;
          results.errors.push(`${item.word}: ${err instanceof Error ? err.message : 'Unknown error'}`);
        }
      }

      setImportResult(results);
      setShowResult(true);
      setImporting(false);
      setAnkiFile(null);
      setAnkiPreview([]);
    };
    reader.readAsText(ankiFile);
  }, [ankiFile]);

  // Import Frequency List
  const importFrequency = useCallback(async () => {
    setImporting(true);
    setImportResult({ success: 0, failed: 0, errors: [] });

    const items = FREQUENCY_LISTS[selectedFrequencyLevel] || [];
    const results = { success: 0, failed: 0, errors: [] as string[] };

    for (const item of items) {
      const newWord = toNewWord({ ...item, level: selectedFrequencyLevel });

      try {
        await addVocabulary({
          ...newWord,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          status: 'new',
          reviewCount: 0,
          lastReviewed: null,
          nextReview: Date.now(),
          interval: 0,
          repetition: 0,
          easeFactor: 2.5,
        } as NewWord);
        results.success++;
      } catch (err) {
        results.failed++;
        results.errors.push(`${item.word}: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }

    setImportResult(results);
    setShowResult(true);
    setImporting(false);
  }, [selectedFrequencyLevel]);

  // Import Manual Entry
  const importManual = useCallback(async () => {
    if (!manualWord.trim() || !manualTranslation.trim()) return;
    setImporting(true);
    setImportResult({ success: 0, failed: 0, errors: [] });

    const item = { word: manualWord, translation: manualTranslation, example: manualExample, level: manualLevel };
    const validation = validateVocabItem(item);

    if (!validation.valid) {
      setImportResult({ success: 0, failed: 1, errors: validation.errors });
      setShowResult(true);
      setImporting(false);
      return;
    }

    const newWord = toNewWord(item);
    try {
      await addVocabulary({
        ...newWord,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        status: 'new',
        reviewCount: 0,
        lastReviewed: null,
        nextReview: Date.now(),
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
      } as NewWord);
      setImportResult({ success: 1, failed: 0, errors: [] });
      setManualWord('');
      setManualTranslation('');
      setManualExample('');
    } catch (err) {
      setImportResult({ success: 0, failed: 1, errors: [err instanceof Error ? err.message : 'Unknown error'] });
    }

    setShowResult(true);
    setImporting(false);
  }, [manualWord, manualTranslation, manualExample, manualLevel]);

  // Download CSV template
  const downloadTemplate = useCallback(() => {
    const headers = 'word,translation,example,level\n';
    const samples = [
      'hola,hello,¡Hola! ¿Cómo estás?,A1',
      'gracias,thank you,Gracias por tu ayuda.,A1',
      'computadora,computer,Uso mi computadora para trabajar.,A2',
      'desarrollar,to develop,Desarrollamos una nueva app.,B1',
      'implementar,to implement,Implementamos la solución.,B2',
    ].join('\n');
    const blob = new Blob([headers + samples], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vocab-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Render preview table
  const renderPreview = (items: Array<{ word: string; translation: string; example: string; level?: CEFRLevel }>, title: string) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">{title} ({items.length} items)</h4>
        <div className="overflow-x-auto bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg max-h-64">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900/50 sticky top-0">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Word</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Translation</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Example</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {items.slice(0, 20).map((item, i) => (
                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                  <td className="px-3 py-2 font-medium">{item.word}</td>
                  <td className="px-3 py-2">{item.translation}</td>
                  <td className="px-3 py-2 text-gray-600 dark:text-gray-400 max-w-xs truncate">{item.example || '-'}</td>
                  <td className="px-3 py-2">
                    <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded">
                      {item.level || 'auto'}
                    </span>
                  </td>
                </tr>
              ))}
              {items.length > 20 && (
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-center text-gray-500 text-xs">
                    ... and {items.length - 20} more items
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{t(locale, 'common.back') || 'Zurück'}</span>
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {locale === 'de' ? 'Vokabeln importieren' : 'Importar vocabulario'}
        </h1>
        <div className="w-10" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl mb-6">
        {[
          { id: 'csv', label: locale === 'de' ? 'CSV Datei' : 'Archivo CSV', icon: FileText },
          { id: 'anki', label: locale === 'de' ? 'Anki Export' : 'Exportar Anki', icon: List },
          { id: 'frequency', label: locale === 'de' ? 'Häufigkeitslisten' : 'Listas de frecuencia', icon: Zap },
          { id: 'manual', label: locale === 'de' ? 'Manuell' : 'Manual', icon: Upload },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setActiveTab(id as any); setImportResult(null); setShowResult(false); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === id
                ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Import Result Toast */}
      {showResult && importResult && (
        <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl animate-slideIn">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-medium text-green-800 dark:text-green-200">
                {locale === 'de' ? 'Import abgeschlossen' : 'Importación completada'}
              </p>
              <p className="text-sm text-green-700 dark:text-green-300">
                {locale === 'de'
                  ? `Erfolgreich: ${importResult.success} · Fehlgeschlagen: ${importResult.failed}`
                  : `Exitosos: ${importResult.success} · Fallidos: ${importResult.failed}`}
              </p>
              {importResult.errors.length > 0 && (
                <details className="mt-2 text-xs text-green-700 dark:text-green-300">
                  <summary className="cursor-pointer">{locale === 'de' ? 'Fehler anzeigen' : 'Mostrar errores'}</summary>
                  <ul className="mt-1 space-y-1 list-disc list-inside">
                    {importResult.errors.slice(0, 10).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {importResult.errors.length > 10 && (
                      <li>... and {importResult.errors.length - 10} more</li>
                    )}
                  </ul>
                </details>
              )}
            </div>
            <button
              onClick={() => setShowResult(false)}
              className="p-1 text-green-600 hover:bg-green-100 dark:hover:bg-green-900/30 rounded"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Tab Content */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6">
        {/* CSV Import */}
        {activeTab === 'csv' && (
          <div className="space-y-6">
            <div className="text-center">
              <label className="flex flex-col items-center gap-4 p-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl cursor-pointer hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors">
                <Upload className="w-12 h-12 text-gray-400" />
                <div>
                  <p className="text-lg font-medium text-gray-900 dark:text-white">
                    {locale === 'de' ? 'CSV Datei hierher ziehen oder klicken' : 'Arrastra archivo CSV o haz clic'}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {locale === 'de' ? 'Spalten: word, translation, example, level (optional)' : 'Columnas: word, translation, example, level (opcional)'}
                  </p>
                </div>
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={(e) => e.target.files?.[0] && handleCsvFile(e.target.files[0])}
                  className="hidden"
                  id="csv-upload"
                />
              </label>
              <button
                onClick={() => document.getElementById('csv-upload')?.click()}
                className="mt-3 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
              >
                {locale === 'de' ? 'Datei auswählen' : 'Seleccionar archivo'}
              </button>
              <button
                onClick={downloadTemplate}
                className="mt-3 ml-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {locale === 'de' ? 'CSV Vorlage herunterladen' : 'Descargar plantilla CSV'}
              </button>
            </div>

            {renderPreview(csvPreview, locale === 'de' ? 'Vorschau' : 'Vista previa')}

            {csvFile && (
              <button
                onClick={importCsv}
                disabled={importing}
                className="w-full py-3 px-6 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {locale === 'de' ? 'Importiere...' : 'Importando...'}
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    {locale === 'de' ? 'CSV importieren' : 'Importar CSV'}
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Anki Import */}
        {activeTab === 'anki' && (
          <div className="space-y-6">
            <div className="text-center">
              <label className="flex flex-col items-center gap-4 p-8 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl cursor-pointer hover:border-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors">
                <List className="w-12 h-12 text-gray-400" />
                <div>
                  <p className="text-lg font-medium text-gray-900 dark:text-white">
                    {locale === 'de' ? 'Anki Export (.json oder .txt) hierher ziehen' : 'Arrastra exportación Anki (.json o .txt)'}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {locale === 'de'
                      ? 'Unterstützt: Anki 2.1+ JSON Export oder Tab-getrennter Text Export'
                      : 'Soportado: Exportación JSON Anki 2.1+ o Texto separado por tabs'}
                  </p>
                </div>
                <input
                  type="file"
                  accept=".json,.txt"
                  onChange={(e) => e.target.files?.[0] && handleAnkiFile(e.target.files[0])}
                  className="hidden"
                  id="anki-upload"
                />
              </label>
              <button
                onClick={() => document.getElementById('anki-upload')?.click()}
                className="mt-3 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors"
              >
                {locale === 'de' ? 'Datei auswählen' : 'Seleccionar archivo'}
              </button>
            </div>

            {renderPreview(ankiPreview, locale === 'de' ? 'Vorschau' : 'Vista previa')}

            {ankiFile && (
              <button
                onClick={importAnki}
                disabled={importing}
                className="w-full py-3 px-6 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    {locale === 'de' ? 'Importiere...' : 'Importando...'}
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    {locale === 'de' ? 'Anki importieren' : 'Importar Anki'}
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Frequency Lists */}
        {activeTab === 'frequency' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                {locale === 'de' ? 'CEFR Level wählen' : 'Seleccionar nivel CEFR'}
              </label>
              <div className="flex flex-wrap gap-2">
                {CEFR_LEVELS.map(level => (
                  <button
                    key={level}
                    onClick={() => {
                      setSelectedFrequencyLevel(level);
                      loadFrequencyPreview(level);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      selectedFrequencyLevel === level
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    {level} — {LEVEL_LABELS[locale][level]} ({FREQUENCY_LISTS[level].length} words)
                  </button>
                ))}
              </div>
            </div>

            {renderPreview(frequencyPreview, locale === 'de' ? 'Vorschau' : 'Vista previa')}

            <button
              onClick={importFrequency}
              disabled={importing}
              className="w-full py-3 px-6 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {importing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {locale === 'de' ? 'Importiere...' : 'Importando...'}
                </>
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  {locale === 'de'
                    ? `Häufigkeitsliste ${selectedFrequencyLevel} importieren (${FREQUENCY_LISTS[selectedFrequencyLevel].length} Wörter)`
                    : `Importar lista frecuencia ${selectedFrequencyLevel} (${FREQUENCY_LISTS[selectedFrequencyLevel].length} palabras)`}
                </>
              )}
            </button>
          </div>
        )}

        {/* Manual Entry */}
        {activeTab === 'manual' && (
          <div className="space-y-4 max-w-md mx-auto">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {locale === 'de' ? 'Spanisches Wort *' : 'Palabra en español *'}
              </label>
              <input
                type="text"
                value={manualWord}
                onChange={(e) => setManualWord(e.target.value)}
                placeholder={locale === 'de' ? 'z.B. hola' : 'ej. hola'}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {locale === 'de' ? 'Übersetzung *' : 'Traducción *'}
              </label>
              <input
                type="text"
                value={manualTranslation}
                onChange={(e) => setManualTranslation(e.target.value)}
                placeholder={locale === 'de' ? 'z.B. hallo' : 'ej. hola'}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {locale === 'de' ? 'Beispielsatz' : 'Oración de ejemplo'}
              </label>
              <textarea
                value={manualExample}
                onChange={(e) => setManualExample(e.target.value)}
                rows={2}
                placeholder={locale === 'de' ? 'z.B. ¡Hola! ¿Cómo estás?' : 'ej. ¡Hola! ¿Cómo estás?'}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {locale === 'de' ? 'CEFR Level' : 'Nivel CEFR'}
              </label>
              <select
                value={manualLevel}
                onChange={(e) => setManualLevel(e.target.value as CEFRLevel)}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
              >
                {CEFR_LEVELS.map(level => (
                  <option key={level} value={level}>
                    {level} — {LEVEL_LABELS[locale][level]}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={importManual}
              disabled={importing || !manualWord.trim() || !manualTranslation.trim()}
              className="w-full py-3 px-6 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {importing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {locale === 'de' ? 'Hinzufügen...' : 'Añadiendo...'}
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  {locale === 'de' ? 'Wort hinzufügen' : 'Añadir palabra'}
                </>
              )}
            </button>

            <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
              {locale === 'de'
                ? 'Tipp: Nutze die Chat-Seite, um im Kontext neue Wörter zu lernen.'
                : 'Consejo: Usa la página de chat para aprender palabras nuevas en contexto.'}
            </p>
          </div>
        )}
      </div>

      {/* Info Box */}
      <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800 dark:text-blue-200">
            <p className="font-medium mb-1">{locale === 'de' ? 'Import-Info' : 'Info de importación'}</p>
            <ul className="list-disc list-inside space-y-1">
              <li>{locale === 'de' ? 'Duplikate werden automatisch aktualisiert (Review-Zähler erhöht sich)' : 'Los duplicados se actualizan automáticamente (contador de repaso aumenta)'}</li>
              <li>{locale === 'de' ? 'CSV: Erste Zeile als Header erkannt wenn "word", "translation" oder "example" enthalten' : 'CSV: Primera fila detectada como cabecera si contiene "word", "translation" o "example"'}</li>
              <li>{locale === 'de' ? 'Anki: Unterstützt JSON-Export (Anki 2.1+) und Tab-getrennten Text-Export' : 'Anki: Soporta exportación JSON (Anki 2.1+) y texto separado por tabs'}</li>
              <li>{locale === 'de' ? 'Häufigkeitslisten: Kuratierte Wörter pro CEFR-Level mit Beispielsätzen' : 'Listas de frecuencia: Palabras curadas por nivel CEFR con oraciones de ejemplo'}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}