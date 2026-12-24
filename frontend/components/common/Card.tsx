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
  type: 'work' | 'home';
};

const CustomCard = React.memo(
  ({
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
                  sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, (max-width: 1536px) 31vw, 520px"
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
