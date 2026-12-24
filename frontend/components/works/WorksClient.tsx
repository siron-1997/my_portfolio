'use client';

import React, { type JSX, useState } from 'react';

import CategoryFilter from '@/components/works/CategoryFilter';
import Contents from '@/components/works/Contents';
import type { WorkCard } from '@/services/portfolio';
import type { WorkCategory } from '@/types/api';

type Props = {
  /** 作品一覧で表示するサマリーデータ */
  worksDatum: WorkCard[];

  /** 作品一覧で表示するカテゴリデータ */
  workCategoriesDatum: WorkCategory[];
};

const WorksClient = React.memo(
  ({ worksDatum, workCategoriesDatum }: Props): JSX.Element => {
    /** 選択されたカテゴリの状態管理 */
    const [selectedCategories, setSelectedCategories] =
      useState<WorkCategory[]>(workCategoriesDatum);

    return (
      <>
        {/** カテゴリフィルター */}
        <CategoryFilter
          data={workCategoriesDatum}
          selectedCategories={selectedCategories}
          setSelectedCategories={setSelectedCategories}
        />
        {/** コンテンツ表示 */}
        <Contents
          onReset={() => setSelectedCategories([])}
          data={worksDatum}
          selectedCategories={
            selectedCategories.length === workCategoriesDatum.length
              ? []
              : selectedCategories
          }
        />
      </>
    );
  },
);

WorksClient.displayName = 'WorksClient';

export default WorksClient;
