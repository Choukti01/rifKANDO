import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, it, afterEach, expect } from 'vitest';
import SellerGrowth from './SellerGrowth';
import api from '../../../services/api';

let language = 'en';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key, i18n: { language } }) }));
vi.mock('../../../services/api', () => ({ default: { get: vi.fn() } }));
afterEach(cleanup);

it.each([['en','Seller growth'],['fr','Croissance des ventes'],['ar','نمو المبيعات']])('shows outcomes and workspace links in %s', async (lang, heading) => {
  language = lang;
  const onPublished = vi.fn();
  api.get.mockResolvedValueOnce({ data: { profile: 3, demand: [], listings: [
    { id: 5, title: 'Test', kind: 'course', section: 'courses', stock:null, views:10, attempts:2, wins:1 },
    { id: 8, title: 'Honey', kind:'product', section:'mida', stock:0, views:0, attempts:0, wins:0, action:'out' }
  ] } });
  render(<MemoryRouter><SellerGrowth owner={1} onPublished={onPublished}/></MemoryRouter>);
  expect(await screen.findByText(heading)).toBeTruthy();
  expect(onPublished).toHaveBeenCalledWith({ owner:1, value:true });
  expect(screen.getByRole('link',{name:/Test/}).getAttribute('href')).toBe('/seller/dashboard/courses/5/edit');
  expect(screen.getByRole('link',{name:/Honey/}).getAttribute('href')).toBe('/seller/dashboard/food-market');
  expect(document.body.textContent).toContain((0.5).toLocaleString(lang,{style:'percent'}));
  expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
});
