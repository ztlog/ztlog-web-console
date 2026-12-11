'use client';

import { useEffect, useState } from 'react';
import { categoriesApi } from '@/lib/api/categories';
import { Category } from '@/lib/api/types';

export function useCategoryList() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    categoriesApi.getList()
      .then(res => {
        setCategories(Array.isArray(res.data) ? res.data : []);
      })
      .catch(e => {
        setError(e instanceof Error ? e.message : '카테고리 로딩 실패');
      });
  }, []);

  return { categories, error };
}