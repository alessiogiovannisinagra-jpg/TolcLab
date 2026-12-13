"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, CircleHelp, RotateCcw, Target } from "lucide-react";
import questionData from "../../../tolclab_full_database.json";

type Question = { text: string; opts: string[]; correct: number };
const questionBank = questionData as Record<string, Question[]>;
const subjects = Object.keys(questionBank);
const QUESTIONS_PER_SESSION = 10;

type SessionStatus = "ready" | "active" | "complete";

export default function PracticeWorkspace() {
  const [subject, setSubject] = useState(subjects[0]);
  const [status, setStatus] = useState<SessionStatus>("ready");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const startSession = () => {
    const available = questionBank[subject] ?? [];
    const selected = [...available].sort(() => Math.random() - 0.5).slice(0, Math.min(QUESTIONS_PER_SESSION, available.length));
    setQuestions(selected);
    setAnswers([]);
    setCurrentIndex(0);
    setStatus("active");
  };

  const currentQuestion = questions[currentIndex];
  const selectedAnswer = answers[currentIndex];
  const correctCount = answers.reduce((total, answer, index) => total + (answer === questions[index]?.correct ? 1 : 0), 0);
  const percentage = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;

  const selectAnswer = (optionIndex: number) => {
    if (selectedAnswer !== undefined) return;
    setAnswers((previous) => [...previous, optionIndex]);
  };

  const goNext = () => {
    if (currentIndex + 1 < questions.length) setCurrentIndex((index) => index + 1);
    else setStatus("complete");
  };

  return (
    <div className="practice-workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PRACTICE CENTER</div>
          <h1>Esercitati</h1>
          <p>Allenati con i quesiti disponibili, verifica le risposte e misura il risultato della sessione.</p>
        </div>
        <div className="date-chip"><Target size={13} style={{ display: "inline", marginRight: 7, verticalAlign: "middle" }} />Banca dati TolcLab</div>
      </div>

      {status === "ready" && (
        <>
          <section className="section-intro">
            <div className="section-intro-icon"><Target /></div>
            <div><strong>Una sessione, dieci domande, un riscontro immediato.</strong><p>Scegli una materia e avvia una sessione di allenamento. Le risposte vengono corrette al momento della selezione.</p></div>
          </section>
          <section className="practice-start-card">
            <div className="practice-start-copy">
              <span className="library-empty-label">NUOVA SESSIONE</span>
              <h2>Da quale materia vuoi iniziare?</h2>
              <p>Seleziona un'area e mettiti alla prova con una selezione di quesiti dal catalogo disponibile.</p>
              <label className="practice-select-label" htmlFor="practice-subject">Materia</label>
              <select id="practice-subject" className="practice-subject-select" value={subject} onChange={(event) => setSubject(event.target.value)}>
                {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <div className="practice-start-meta"><span><CircleHelp size={15} /> {questionBank[subject]?.length ?? 0} quesiti disponibili</span><span><CheckCircle2 size={15} /> {Math.min(QUESTIONS_PER_SESSION, questionBank[subject]?.length ?? 0)} domande per sessione</span></div>
              <button className="practice-primary-button" onClick={startSession}>Inizia esercitazione <ArrowRight size={15} /></button>
            </div>
            <div className="practice-start-art"><Target size={52} /><span>LEARNING BY DOING</span></div>
          </section>
          <div className="section-head"><h3>Materie disponibili</h3><span className="subtle-note">{subjects.length} aree · {Object.values(questionBank).reduce((sum, list) => sum + list.length, 0).toLocaleString("it-IT")} quesiti</span></div>
          <section className="practice-subject-grid">
            {subjects.map((name) => <button key={name} className={subject === name ? "practice-subject-card selected" : "practice-subject-card"} onClick={() => setSubject(name)}><span>{name}</span><strong>{questionBank[name].length}</strong><small>quesiti</small></button>)}
          </section>
        </>
      )}

      {status === "active" && currentQuestion && (
        <section className="practice-session">
          <div className="practice-session-top">
            <div><span className="library-empty-label">{subject.toUpperCase()}</span><h2>Sessione di allenamento</h2></div>
            <button className="practice-exit-button" onClick={() => setStatus("ready")}>Esci dalla sessione</button>
          </div>
          <div className="practice-progress-meta"><span>Domanda {currentIndex + 1} di {questions.length}</span><span>{Math.round(((currentIndex + 1) / questions.length) * 100)}%</span></div>
          <div className="practice-progress-track"><span style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} /></div>
          <article className="practice-question-card">
            <div className="practice-question-number">DOMANDA {String(currentIndex + 1).padStart(2, "0")}</div>
            <h3>{currentQuestion.text}</h3>
            <div className="practice-options">
              {currentQuestion.opts.map((option, index) => {
                const answered = selectedAnswer !== undefined;
                const isCorrect = index === currentQuestion.correct;
                const isSelected = selectedAnswer === index;
                const stateClass = answered && isCorrect ? " correct" : answered && isSelected && !isCorrect ? " incorrect" : isSelected ? " chosen" : "";
                return <button key={index} className={`practice-option${stateClass}`} onClick={() => selectAnswer(index)} disabled={answered}><span className="practice-option-letter">{String.fromCharCode(65 + index)}</span><span>{option}</span>{answered && isCorrect && <CheckCircle2 size={17} />}</button>;
              })}
            </div>
            {selectedAnswer !== undefined && (
              <div className={selectedAnswer === currentQuestion.correct ? "practice-feedback correct" : "practice-feedback incorrect"}>
                <strong>{selectedAnswer === currentQuestion.correct ? "Risposta corretta" : "Risposta non corretta"}</strong>
                <span>{selectedAnswer === currentQuestion.correct ? "Ottimo lavoro. Puoi passare alla domanda successiva." : `La risposta corretta è: ${currentQuestion.opts[currentQuestion.correct]}`}</span>
              </div>
            )}
          </article>
          <div className="practice-session-bottom"><span>{answers.filter((answer, index) => answer === questions[index]?.correct).length} risposte corrette finora</span><button className="practice-primary-button" onClick={goNext} disabled={selectedAnswer === undefined}>{currentIndex + 1 === questions.length ? "Termina sessione" : "Prossima domanda"} <ArrowRight size={15} /></button></div>
        </section>
      )}

      {status === "complete" && (
        <section className="practice-result-card">
          <div className="practice-result-icon"><CheckCircle2 size={30} /></div>
          <span className="library-empty-label">SESSIONE COMPLETATA</span>
          <h2>Hai concluso l'esercitazione.</h2>
          <div className="practice-score">{correctCount}<span>/{questions.length}</span></div>
          <p className="practice-result-percent">{percentage}% di risposte corrette · {subject}</p>
          <div className="practice-result-breakdown"><div><strong>{correctCount}</strong><span>Corrette</span></div><div><strong>{questions.length - correctCount}</strong><span>Da rivedere</span></div><div><strong>{questions.length}</strong><span>Totali</span></div></div>
          <div className="practice-result-actions"><button className="practice-primary-button" onClick={startSession}><RotateCcw size={15} /> Ripeti esercitazione</button><button className="practice-secondary-button" onClick={() => setStatus("ready")}>Scegli un'altra materia</button></div>
          <p className="practice-result-note">Il risultato è mostrato in questa sessione. Il salvataggio nello storico personale sarà collegato con l'autenticazione e il database.</p>
        </section>
      )}
    </div>
  );
}
