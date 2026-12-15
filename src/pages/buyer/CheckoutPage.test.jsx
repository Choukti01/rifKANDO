import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import CheckoutPage from './CheckoutPage'

const state = vi.hoisted(() => ({ post: vi.fn(), navigate: vi.fn(), resetCart: vi.fn(), success: vi.fn(), error: vi.fn(), section: 'products' }))
vi.mock('react-router-dom', () => ({ useNavigate: () => state.navigate }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }))
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { name: 'Test Buyer', email: 'buyer@example.test', phone: '0600000000' } }) }))
vi.mock('../../hooks/useCart', () => ({ default: () => ({
  cart: [{ id: 1, title: 'Test product', quantity: 1, price: 25, type: 'product', marketplace_section: state.section }],
  getCartTotal: () => 25,
  resetCartAfterOrder: state.resetCart,
}) }))
vi.mock('../../services/api', () => ({ default: { post: state.post } }))
vi.mock('react-hot-toast', () => ({ default: { success: state.success, error: state.error } }))
vi.mock('../../components/common/CodPriceSummary', () => ({ default: () => null }))

beforeEach(() => {
  vi.resetAllMocks()
  state.section = 'products'
  state.post.mockImplementation((path) => path === '/orders'
    ? Promise.resolve({ data: { success: true, order: { id: 123 } } })
    : Promise.reject(new Error('Telemetry unavailable')))
})

it('opens the committed order even when telemetry is unavailable, without resending cart deletes', async () => {
  render(<CheckoutPage />)
  fireEvent.change(screen.getByLabelText(/buyer.checkout.address/), { target: { value: 'Test street 1' } })
  fireEvent.change(screen.getByLabelText(/buyer.checkout.city/), { target: { value: 'Rabat' } })
  fireEvent.click(screen.getByRole('button', { name: 'buyer.checkout.continuePayment' }))
  expect(state.post.mock.calls.filter(([path]) => path.includes('/telemetry')).map(([, body]) => body)).toEqual([{ stage: 'opened' }])
  fireEvent.click(screen.getByRole('button', { name: 'buyer.checkout.reviewOrder' }))
  fireEvent.click(screen.getByRole('button', { name: 'buyer.checkout.placeCodOrder' }))
  await waitFor(() => expect(state.navigate).toHaveBeenCalledWith('/orders/123'))
  expect(state.resetCart).toHaveBeenCalledOnce()
  expect(state.error).not.toHaveBeenCalled()
  expect(state.post.mock.calls.filter(([path]) => path === '/orders')).toHaveLength(1)
  expect(state.post.mock.calls.filter(([path]) => path.includes('/telemetry')).map(([, body]) => body)).toEqual([
    { stage: 'opened' }, { stage: 'review_reached' }, { stage: 'submit_attempted' },
  ])
})

it('does not mix Food Market checkout activity into Products analytics', () => {
  state.section = 'mida'
  render(<CheckoutPage />)
  expect(state.post).not.toHaveBeenCalled()
})
