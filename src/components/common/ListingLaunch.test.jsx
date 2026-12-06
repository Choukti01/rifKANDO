import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AddProduct from '../../pages/seller/products/AddProduct';
import AddMidaListing from '../../pages/seller/mida/AddMidaListing';
import { listingDraftKey, readListingDraft, serializeListingDraft, LISTING_DRAFT_TTL } from '../../utils/listingDraft';

const mocks = vi.hoisted(() => ({ post: vi.fn(), userId: 9, language: 'en' }));
vi.mock('../../hooks/useAuth', () => ({ default: () => ({ user: { id: mocks.userId } }) }));
vi.mock('../../services/api', () => ({ default: { post: mocks.post } }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key, i18n: { language: mocks.language } }) }));
vi.mock('../MediaUploader', () => ({ default: ({ onMediaUploaded, onUploadStateChange, existingMedia }) => <div>
  <button type="button" onClick={() => onUploadStateChange(true)}>Start upload</button>
  <button type="button" onClick={() => { onMediaUploaded([{ type: 'image', url: '/uploads/media/cover.jpg' }]); onUploadStateChange(false); }}>Finish upload</button>
  <span>{existingMedia.length} uploaded</span>
</div> }));

const product = { title: 'Olive wood bowl', description: 'Handmade locally from olive wood.', price: '80', stock: '3', origin_city: 'Nador' };
const cover = [{ type: 'image', url: '/uploads/media/cover.jpg' }];
const renderPage = (Page) => render(<MemoryRouter><Page /></MemoryRouter>);
const seed = (kind, form, media = cover) => localStorage.setItem(listingDraftKey(mocks.userId, kind), serializeListingDraft(form, media));

describe('first-listing journey', () => {
  beforeEach(() => { localStorage.clear(); mocks.post.mockReset(); mocks.userId = 9; mocks.language = 'en'; });
  afterEach(cleanup);

  it('restores a product draft, previews privately, and shares a confirmed listing', async () => {
    seed('product', product);
    mocks.post.mockResolvedValue({ data: { success: true, product: { id: 41 } } });
    const { container } = renderPage(AddProduct);
    expect(screen.getByText('Draft restored from this device.')).toBeInTheDocument();
    const preview = container.querySelector('details');
    fireEvent.click(within(preview).getByText('Preview for buyers'));
    expect(within(preview).getByText(product.title)).toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Start upload'));
    expect(screen.getByText('productForm.publish')).toBeDisabled();
    fireEvent.click(screen.getByText('Finish upload'));
    fireEvent.submit(container.querySelector('form'));
    expect(await screen.findByRole('link', { name: 'View listing' })).toHaveAttribute('href', '/product/41');
    expect(localStorage.getItem(listingDraftKey(9, 'product'))).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Share listing' }));
    expect(await screen.findByRole('textbox', { name: 'Public listing link' })).toHaveValue(window.location.origin + '/product/41');
  });

  it('keeps a failed draft, and never restores it into a different account', async () => {
    seed('product', product);
    mocks.post.mockRejectedValue({ response: { data: { fields: [{ field: 'title', message: 'Check the title' }] } } });
    const { container, rerender } = renderPage(AddProduct);
    fireEvent.submit(container.querySelector('form'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Check the title');
    expect(localStorage.getItem(listingDraftKey(9, 'product'))).toContain(product.title);
    mocks.userId = 10;
    rerender(<MemoryRouter><AddProduct /></MemoryRouter>);
    expect(container.querySelector('[name=title]')).toHaveValue('');
    expect(localStorage.getItem(listingDraftKey(10, 'product'))).toBeNull();
  });

  it('requires Food Market confirmation again after resume and preserves food fields on publish', async () => {
    seed('food-market', { ...product, food_channel: 'kitchen', category: 'meals', food_origin: 'Local kitchen', ingredients: 'Olives and herbs', food_confirmed: true });
    mocks.post.mockResolvedValue({ data: { success: true, product: { id: 42 } } });
    const { container } = renderPage(AddMidaListing);
    const confirmation = container.querySelector('[name=food_confirmed]');
    expect(confirmation).not.toBeChecked();
    fireEvent.submit(container.querySelector('form'));
    expect(mocks.post).not.toHaveBeenCalled();
    fireEvent.click(confirmation);
    fireEvent.submit(container.querySelector('form'));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/products', expect.objectContaining({
      marketplace_section: 'mida', food_channel: 'kitchen', ingredients: 'Olives and herbs', media: cover,
    })));
    expect(await screen.findByRole('link', { name: 'View listing' })).toHaveAttribute('href', '/product/42');
    expect(localStorage.getItem(listingDraftKey(9, 'food-market'))).toBeNull();
  });

  it('rejects expired or malformed drafts and drops unsafe media references', () => {
    const raw = serializeListingDraft(product, [{ type: 'image', url: 'javascript:alert(1)' }], 100);
    expect(readListingDraft(raw, product, 101)?.media).toEqual([]);
    expect(readListingDraft(raw, product, 100 + LISTING_DRAFT_TTL)).toBeNull();
    expect(readListingDraft('broken-json', product)).toBeNull();
  });
});
