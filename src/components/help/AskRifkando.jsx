import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '../../config/supportContact'
import { assistantCopy, helpAnswers, matchHelpQuestion, MAX_QUESTION_LENGTH, QUICK_TOPICS } from './askRifkandoContent'
import ThunderboltChat from './ThunderboltChat'
import './askRifkando.css'

export default function AskRifkando() {
  const { i18n } = useTranslation()
  const locale = ['fr', 'ar'].includes(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en'
  const copy = assistantCopy[locale]
  const [question, setQuestion] = useState('')
  const [answerId, setAnswerId] = useState(null)
  const answer = helpAnswers[answerId]

  function submitQuestion(event) {
    event.preventDefault()
    if (!question.trim()) return
    setAnswerId(matchHelpQuestion(question) ?? 'unknown')
    setQuestion('')
  }

  return (
    <section className="ask-rifkando" aria-labelledby="ask-rifkando-title" lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <header className="ask-rifkando__heading">
        <span className="ask-rifkando__icon"><ChatBubbleLeftRightIcon aria-hidden="true" /></span>
        <div><h2 id="ask-rifkando-title">{copy.title}</h2><p>{copy.description}</p></div>
      </header>
      <form onSubmit={submitQuestion}>
        <label htmlFor="ask-rifkando-question">{copy.label}</label>
        <div className="ask-rifkando__controls">
          <input id="ask-rifkando-question" type="search" value={question} placeholder={copy.placeholder}
            maxLength={MAX_QUESTION_LENGTH} dir="auto" autoComplete="off"
            aria-describedby="ask-rifkando-privacy" onChange={event => setQuestion(event.target.value)} />
          <button type="submit" disabled={!question.trim()}>{copy.submit}</button>
        </div>
        <p className="ask-rifkando__privacy" id="ask-rifkando-privacy">{copy.privacy}</p>
      </form>
      <div className={answerId ? 'ask-rifkando__answer is-visible' : 'ask-rifkando__answer'} role="status" aria-live="polite" aria-atomic="true">
        {answer ? (
          <><h3>{answer[locale][0]}</h3><p>{answer[locale][1]}</p><Link to={answer.href}>{answer[locale][2]}</Link></>
        ) : answerId ? (
          <><p>{copy.unknown}</p><Link to="/contact">{copy.contact}</Link></>
        ) : null}
      </div>
      <div className="ask-rifkando__topics" role="group" aria-label={copy.topics}>
        {QUICK_TOPICS.map(id => (
          <button key={id} type="button" aria-pressed={answerId === id} onClick={() => setAnswerId(id)}>
            {helpAnswers[id][locale][0]}
          </button>
        ))}
      </div>
      <p className="ask-rifkando__contact">{copy.contact}: <a href={SUPPORT_MAILTO} dir="ltr">{SUPPORT_EMAIL}</a></p>
      <ThunderboltChat />
    </section>
  )
}
