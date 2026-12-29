import { ViewTransition } from 'react';
import Image from 'next/image';

import {
  ABOUT_PROFILE_IMAGE_ALT,
  ABOUT_PROFILE_IMAGE_PATH,
} from '@/constants/about';
import s from '@/styles/about.module.css';

export default function ProfileImage() {
  return (
    <ViewTransition name="about-ring" default="none" share="about-rim">
      <div className={s.portrait}>
        <Image
          src={ABOUT_PROFILE_IMAGE_PATH}
          alt={ABOUT_PROFILE_IMAGE_ALT}
          width={460}
          height={460}
          sizes="(min-width: 1024px) 428px, (min-width: 768px) 300px, 257px"
          preload
        />
        <svg
          id="about-ring"
          className={s.rim}
          aria-hidden="true"
          viewBox="0 0 100 100"
        >
          <circle
            cx="50"
            cy="50"
            r="49.7"
            fill="none"
            stroke="currentColor"
            strokeWidth=".6"
            strokeLinecap="round"
            pathLength="100"
            transform="rotate(-90 50 50)"
          />
        </svg>
      </div>
    </ViewTransition>
  );
}
