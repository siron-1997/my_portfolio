'use client';

import React, { type JSX } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import {
  Card,
  CardActions,
  CardContent,
  CardMedia,
  Typography,
} from '@mui/material';

import { APP_THEME_COLORS } from '@/constants/colors';
import s from '@/styles/common.module.css';

type Props = {
  /** カード画像の URL */
  image?: string;

  /** リンク先のパス */
  link?: string;

  /** 画像の代替テキスト */
  alt?: string;

  /** カードのタイトル */
  title: string;

  /** カードの説明 */
  description: string;

  /** カテゴリの種類 */
  categoryType: string;

  /** カードの種類 */
  count?: number;
  type: 'work' | 'home';
};

const CustomCard = React.memo(
  ({
    count = 3,
    image = '',
    alt = '',
    link = '',
    title,
    description,
    categoryType,
  }: Props): JSX.Element => {
    return (
      <div className="content">
        <Card
          className={`card ${s.card}`}
          sx={{ bgcolor: APP_THEME_COLORS.bgColor.dark.sub }}
        >
          {image && (
            <CardMedia className={s.card_media}>
              {/* カード画像 */}
              <Link href={link}>
                <Image
                  src={image}
                  alt={alt}
                  width={520}
                  height={390}
                  sizes={
                    count === 1
                      ? 'min(92vw, 420px)'
                      : count === 2
                        ? '(max-width: 767px) min(92vw, 420px), min(46vw, 520px)'
                        : '(max-width: 767px) min(92vw, 420px), (max-width: 1023px) 46vw, min(31vw, 540px)'
                  }
                />
              </Link>
            </CardMedia>
          )}

          <CardContent className={s.txt_container}>
            <Link href={link}>
              {/* タイトル */}
              <Typography component="h4" variant="h4">
                {title}
              </Typography>

              {/* 説明 */}
              <Typography component="p" variant="p" className="card_paragraph">
                {description}
              </Typography>
            </Link>
          </CardContent>

          {/* カテゴリタグ */}
          <CardActions className={s.tags}>
            <Typography variant="tag">{categoryType}</Typography>
          </CardActions>
        </Card>
      </div>
    );
  },
);

CustomCard.displayName = 'CustomCard';

export default CustomCard;
