import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { THUNDERBOLT_CHAT_URL } from '../../config/thunderbolt'
import './thunderboltChat.css'

const chatCopy = {
  en: {
    open: 'Chat with the assistant in English', close: 'Close chat',
    notice: 'This opens an English-only AI chat hosted by Thunderbolt. Don’t share passwords, payment details, or personal information.',
    title: 'rifKANDO Help Assistant, hosted by Thunderbolt', external: 'Open Thunderbolt in a new tab',
  },
  fr: {
    open: 'Discuter avec l’assistant en anglais', close: 'Fermer la discussion',
    notice: 'Cette discussion avec une IA est hébergée par Thunderbolt et disponible uniquement en anglais. Ne partagez ni mot de passe, ni données de paiement, ni informations personnelles.',
    title: 'Assistant rifKANDO hébergé par Thunderbolt', external: 'Ouvrir Thunderbolt dans un nouvel onglet',
  },
  ar: {
    open: 'تحدّث مع المساعد بالإنجليزية', close: 'أغلق المحادثة',
    notice: 'تستضيف Thunderbolt هذه المحادثة مع مساعد ذكي، وهي متاحة بالإنجليزية فقط. لا تشارك كلمات المرور أو بيانات الدفع أو المعلومات الشخصية.',
    title: 'مساعد rifKANDO المستضاف لدى Thunderbolt', external: 'افتح Thunderbolt في علامة تبويب جديدة',
  },
}

export default function ThunderboltChat() {
  const { i18n } = useTranslation()
  const copy = chatCopy[i18n.resolvedLanguage] ?? chatCopy.en
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const noticeId = useId()
  if (!THUNDERBOLT_CHAT_URL) return null

  return (
    <div className="rifkando-thunderbolt">
      <p id={noticeId}>{copy.notice}</p>
      <button type="button" aria-expanded={open} aria-controls={panelId} aria-describedby={noticeId}
        onClick={() => setOpen(value => !value)}>{open ? copy.close : copy.open}</button>
      <div id={panelId} hidden={!open}>
        {open && (
          <>
            <iframe title={copy.title} src={THUNDERBOLT_CHAT_URL} referrerPolicy="no-referrer"
              sandbox="allow-scripts allow-same-origin allow-forms" />
            <a href={THUNDERBOLT_CHAT_URL} target="_blank" rel="noopener noreferrer">{copy.external}</a>
          </>
        )}
      </div>
    </div>
  )
}
