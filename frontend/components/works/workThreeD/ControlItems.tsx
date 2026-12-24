'use client';

import React from 'react';

import { ListItem, Typography } from '@mui/material';
import type { CSSProperties, JSX } from 'react';

import { WORK_THREE_D_UI_COLORS } from '@/constants/colors';

type Props = {
  /** コントロールパネルの項目タイトル */
  title: string;
  selected?: boolean;
  disabled?: boolean;

  /** コントロールパネルの項目説明 */
  description: string;

  /** コントロールパネルの項目インデックス */
  index: number;

  /** コントロールパネルの項目のクラス名 */
  className: string;

  /** コントロールパネルの項目のスタイル */
  style?: CSSProperties;

  /** コントロールパネルの項目のクリックイベントハンドラ */
  onClick: (index: number) => void;
};

const ControlItems = React.memo(
  ({
    title,
    selected,
    disabled,
    description,
    index,
    className,
    style,
    onClick,
  }: Props): JSX.Element => {
    /** カスタムスタイル */
    const customStyles = {
      fontSize: 15,
      lineHeight: 1.2,
      letterSpacing: 1,
      borderRadius: 10,
      cursor: 'inherit',
      border: `2px solid ${WORK_THREE_D_UI_COLORS.borderDefault}`,
      backgroundColor: WORK_THREE_D_UI_COLORS.bgTransparent,
      padding: '2px 7px 3px 7px',
    };

    return (
      <ListItem className={className} style={style}>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={selected}
          onClick={() => onClick(index)}
        >
          {/* タイトル */}
          <Typography
            component="span"
            variant="h5"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: 17,
              lineHeight: 1.5,
              mb: 0.5,
            }}
          >
            {/* インデックス */}
            <Typography component="span" sx={customStyles}>
              {index + 1}
            </Typography>

            {title}
          </Typography>

          {/* 説明文 */}
          <Typography
            component="span"
            variant="p"
            sx={{ display: 'block', fontSize: 13, lineHeight: 1.5, m: 0 }}
          >
            {description}
          </Typography>
        </button>
      </ListItem>
    );
  },
);

ControlItems.displayName = 'ControlItems';

export default ControlItems;
