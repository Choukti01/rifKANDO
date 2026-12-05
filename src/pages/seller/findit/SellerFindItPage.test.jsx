import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SellerFindItPage from './SellerFindItPage';
import * as api from '../../../services/api';

const translate = key => key;
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: translate, i18n: { language: 'en' } }) }));
vi.mock('../../../services/api', () => ({
  createFinditOffer: vi.fn(), getFinditRequests: vi.fn(), getSellerFinditOffers: vi.fn(),
  getSellerFinditMatches: vi.fn(), withdrawFinditOffer: vi.fn(), getMyProducts: vi.fn(),
}));
const request = { id: 7, title: 'HP laptop portable', city: 'Nador', preferred_condition: 'new' };
const product = { id: 3, title: 'HP laptop portable', description: 'A laptop for everyday work.', price: 1000, stock: 1, status: 'published', condition: 'new' };

describe('FINDit seller suggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getFinditRequests.mockResolvedValue({ data: { requests: [] } });
    api.getSellerFinditOffers.mockResolvedValue({ data: { offers: [] } });
    api.getSellerFinditMatches.mockResolvedValue({ data: { matches: [{ request, product }] } });
    api.getMyProducts.mockResolvedValue({ data: { products: [product] } });
  });
  it('prefills a fresh owned listing only after seller review, without sending an offer', async () => {
    render(<SellerFindItPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review offer' }));
    await waitFor(() => expect(screen.getByLabelText('Link one of your listings (optional)')).toHaveValue('3'));
    expect(screen.getByLabelText('findit.seller.solutionDescription')).toHaveValue(product.description);
    expect(api.createFinditOffer).not.toHaveBeenCalled();
  });
  it('does not preselect a stale sold-out suggestion', async () => {
    api.getMyProducts.mockResolvedValue({ data: { products: [{ ...product, stock: 0 }] } });
    render(<SellerFindItPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review offer' }));
    await waitFor(() => expect(api.getMyProducts).toHaveBeenCalled());
    expect(screen.getByLabelText('Link one of your listings (optional)')).toHaveValue('');
    expect(api.createFinditOffer).not.toHaveBeenCalled();
  });
  it('keeps normal requests usable when suggestions fail', async () => {
    api.getSellerFinditMatches.mockRejectedValue(new Error('offline'));
    render(<SellerFindItPage />);
    expect(await screen.findByRole('status')).toHaveTextContent('Suggestions are temporarily unavailable');
    expect(api.getFinditRequests).toHaveBeenCalled();
  });
});
