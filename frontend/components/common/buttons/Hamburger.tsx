'use client';

import React, { type JSX } from 'react';
import Image from 'next/image';

import cn from 'classnames';

import { HAMBURGER_ICON_PATH } from '@/constants/common';
import s from '@/styles/common.module.css';

type Props = {
  /** クラス名 */
  className?: string;

  /** ハンバーガーメニューをクリックした際のコールバック */
  onOpen: () => void;
};

const Hamburger = React.memo(({ className, onOpen }: Props): JSX.Element => {
  const classNames = cn(className, s.hamburger);

  return (
    <button
      type="button"
      className={classNames}
      onClick={onOpen}
      aria-label="メニューを開く"
    >
      <Image
        src={HAMBURGER_ICON_PATH}
        alt=""
        width={50}
        height={50}
        quality={1}
        priority={true}
        className={s.hamburger_icon}
      />
    </button>
  );
});

Hamburger.displayName = 'Hamburger';

export default Hamburger;
