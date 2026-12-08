// 路由：每個網址對應一個畫面。用 HashRouter（網址會有 #），放到 GitHub Pages 不需要額外設定。
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SettingsProvider } from './settings'
import { ToastProvider } from './components/Toast'
import Main from './pages/Main'
import Results from './pages/Results'
import Detail from './pages/Detail'
import PhraseDetail from './pages/PhraseDetail'
import Flashcard from './pages/Flashcard'
import Quiz from './pages/Quiz'
import Books from './pages/Books'
import BookDetail from './pages/BookDetail'
import Import from './pages/Import'
import ImportPreview from './pages/ImportPreview'
import ImportPaste from './pages/ImportPaste'
import Review from './pages/Review'
import Settings from './pages/Settings'
import Lessons from './pages/Lessons'
import LessonWeek from './pages/LessonWeek'
import LessonDetail from './pages/LessonDetail'
import LessonImport from './pages/LessonImport'
import LessonQuiz from './pages/LessonQuiz'
import LessonPaste from './pages/LessonPaste'
import { startDict } from './data/entry'

// 一打開 App 就在背景載入離線字典
startDict()

export default function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <HashRouter>
          <div className="app">
            <Routes>
              <Route path="/" element={<Main />} />
              <Route path="/search" element={<Results />} />
              <Route path="/word/:id" element={<Detail />} />
              <Route path="/phrase/:id" element={<PhraseDetail />} />
              <Route path="/flashcard" element={<Flashcard />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/lessons" element={<Lessons />} />
              <Route path="/lessons/import" element={<LessonImport />} />
              <Route path="/lessons/paste" element={<LessonPaste />} />
              <Route path="/lessons/quiz" element={<LessonQuiz />} />
              <Route path="/lessons/week/:monday" element={<LessonWeek />} />
              <Route path="/lessons/:id" element={<LessonDetail />} />
              <Route path="/books" element={<Books />} />
              <Route path="/books/:id" element={<BookDetail />} />
              <Route path="/import" element={<Import />} />
              <Route path="/import/preview" element={<ImportPreview />} />
              <Route path="/import/paste" element={<ImportPaste />} />
              <Route path="/review" element={<Review />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </HashRouter>
      </ToastProvider>
    </SettingsProvider>
  )
}
