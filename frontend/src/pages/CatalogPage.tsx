import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  Check,
  X,
  Lock,
} from 'lucide-react';
import { bookApi, borrowApi, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Book } from '../types';

export function CatalogPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [keyword, setKeyword] = useState('');
  const [filterStock, setFilterStock] = useState<'all' | 'available'>('all');
  const [loading, setLoading] = useState(true);
  const [borrowingId, setBorrowingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formAuthor, setFormAuthor] = useState('');
  const [formCopies, setFormCopies] = useState(1);
  const [saving, setSaving] = useState(false);

  const loadBooks = useCallback(async (search = '') => {
    setLoading(true);
    try {
      const data = search.trim() ? await bookApi.search(search.trim()) : await bookApi.getAll();
      setBooks(data);
    } catch (err) {
      showToast('error', 'Catalog Load Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadBooks(keyword);
  };

  const handleBorrow = async (book: Book) => {
    if (!user) return;
    setBorrowingId(book.bookId);
    try {
      const loan = await borrowApi.borrowBook(user.id, book.bookId);
      showToast(
        'success',
        'Resource Checked Out',
        `Borrowed "${book.title}" (Loan #${loan.borrowId}). Due in 7 days.`
      );
      await loadBooks(keyword);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to borrow book';
      showToast('error', 'Checkout Blocked', msg);
    } finally {
      setBorrowingId(null);
    }
  };

  const openCreateModal = () => {
    setEditingBook(null);
    setFormTitle('');
    setFormAuthor('');
    setFormCopies(5);
    setModalOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    setFormTitle(book.title);
    setFormAuthor(book.author);
    setFormCopies(book.availableCopies);
    setModalOpen(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingBook) {
        await bookApi.update(editingBook.bookId, {
          title: formTitle,
          author: formAuthor,
          availableCopies: formCopies,
        });
        showToast('success', 'Catalog Updated', `"${formTitle}" saved.`);
      } else {
        const created = await bookApi.create({
          title: formTitle,
          author: formAuthor,
          availableCopies: formCopies,
        });
        showToast(
          'success',
          'Catalog Entry Added',
          `"${created.title}" now has ${created.availableCopies} copies.`
        );
      }
      setModalOpen(false);
      await loadBooks(keyword);
    } catch (err) {
      showToast('error', 'Save Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (book: Book) => {
    if (!window.confirm(`Delete "${book.title}" from the catalog?`)) return;
    try {
      await bookApi.remove(book.bookId);
      showToast('info', 'Book Removed', `"${book.title}" was deleted by Admin.`);
      await loadBooks(keyword);
    } catch (err) {
      showToast('error', 'Delete Failed', err instanceof Error ? err.message : 'Error');
    }
  };

  const displayedBooks = books.filter((b) =>
    filterStock === 'available' ? b.availableCopies > 0 : true
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Academic Digital Collection
          </p>
          <h1 className="text-4xl font-semibold text-slate-900 mt-1">Digital Catalog</h1>
          <p className="text-sm text-slate-500 mt-1">
            Browse academic titles, verify real-time copy inventory, and initiate circulation loans.
          </p>
        </div>

        {isAdmin ? (
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700 transition-all"
          >
            <Plus className="h-4 w-4" />
            Add Digital Book
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-medium text-indigo-700">
            <Lock className="h-3.5 w-3.5" />
            Catalog curation managed by Librarians
          </span>
        )}
      </div>

      {/* Search & Filter */}
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search by book title or author (e.g. SOA, Erl, Microservices)..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <select
          value={filterStock}
          onChange={(e) => setFilterStock(e.target.value as 'all' | 'available')}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
        >
          <option value="all">All Copies</option>
          <option value="available">Available Only</option>
        </select>
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          Search
        </button>
        {keyword && (
          <button
            type="button"
            onClick={() => {
              setKeyword('');
              loadBooks('');
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        )}
      </form>

      {/* Catalog Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : displayedBooks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-800">No matching resources found</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing your search filter.</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedBooks.map((book) => {
            const inStock = book.availableCopies > 0;
            return (
              <div
                key={book.bookId}
                className="flex flex-col justify-between rounded-2xl border border-indigo-100 border-t-4 border-t-indigo-500 bg-white p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-mono text-[11px] font-semibold text-indigo-600 bg-indigo-50 rounded-md px-2 py-0.5">
                      BOOK #{book.bookId}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        inStock
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {inStock ? `${book.availableCopies} available` : 'Out of stock'}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900 leading-snug">
                    {book.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">by {book.author}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleBorrow(book)}
                    disabled={!inStock || borrowingId === book.bookId}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {borrowingId === book.bookId ? 'Processing...' : 'Borrow Book'}
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        onClick={() => openEditModal(book)}
                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="Edit book"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(book)}
                        className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Delete book"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Admin Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold text-slate-900">
                {editingBook ? 'Edit Digital Resource' : 'Catalog New Resource'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBook} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Author
                </label>
                <input
                  type="text"
                  required
                  value={formAuthor}
                  onChange={(e) => setFormAuthor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  {editingBook ? 'Available Copies' : 'Copies to Add (Merges if Title+Author Exists)'}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={formCopies}
                  onChange={(e) => setFormCopies(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingBook ? 'Update Book' : 'Add to Catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
