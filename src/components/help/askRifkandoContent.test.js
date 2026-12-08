import { describe, expect, it } from 'vitest'
import { assistantCopy, helpAnswers, matchHelpQuestion, MAX_QUESTION_LENGTH, QUICK_TOPICS } from './askRifkandoContent'

describe('Ask rifKANDO', () => {
  it.each([
    ['Where is my order?', 'tracking'],
    ['OÙ EST MA COMMANDE ?', 'tracking'],
    ['فين وصل طلبي؟', 'tracking'],
    ['كيف يعمل الدَّفع عند الاستِلام؟', 'delivery'],
    ['نخلص حتى يوصل؟', 'delivery'],
    ['Comment créer un compte ?', 'account'],
    ['Trouvez-le', 'findit'],
    ['كيف نستعمل جدها؟', 'findit'],
    ['What are the seller fees?', 'fees'],
    ['Comment publier une annonce ?', 'selling'],
    ['Can I get a refund?', 'support'],
    ['Comment suivre un cours ?', 'courses'],
    ['أين أطلب خدمة؟', 'services'],
    ['Où trouver le marché alimentaire ?', 'food'],
    [' ', null],
    ['accountant', null],
    ['seller login', null],
    ['Nothing matches here', null],
    ['<script>alert(1)</script>', null],
    ['x'.repeat(MAX_QUESTION_LENGTH) + ' refund', null],
  ])('safely matches %s', (question, topic) => {
    expect(matchHelpQuestion(question)).toBe(topic)
  })

  it('provides every answer and topic in each supported language', () => {
    expect(QUICK_TOPICS.every(topic => helpAnswers[topic])).toBe(true)
    for (const locale of ['en', 'fr', 'ar']) {
      expect(Object.keys(assistantCopy[locale]).sort()).toEqual(Object.keys(assistantCopy.en).sort())
      for (const answer of Object.values(helpAnswers)) {
        expect(answer.href).toMatch(/^\/[a-z-]+$/)
        expect(answer[locale]).toHaveLength(3)
        expect(answer[locale].every(value => typeof value === 'string' && value.trim())).toBe(true)
      }
    }
  })
})
