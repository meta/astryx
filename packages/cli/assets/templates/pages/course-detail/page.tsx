// Copyright (c) Meta Platforms, Inc. and affiliates.
//
// Course Detail — a long-form sales page for a single offering: a curriculum
// and a purchase rail. The main column carries the course head with the
// save/share actions, the teacher row and the fact tiles, the about block
// with skill chips, a searchable module syllabus, the instructor with
// credentials, what the price covers, and the written reviews; the rail
// carries the price, the start picker and the weekly-pace slider that
// computes a finish date; below both run the next-course rail, the numbered
// questions and the closing band.
//
// Authored to the template contract: the page composes from core components
// and every value rides a token or a component prop. The custom styles are
// the sticky purchase rail below — Astryx layout primitives expose no sticky
// prop yet (core issue #2613) — one fixed width for the rating counts, the
// size container on the next-course rail, and the lesson rows' title widths;
// nothing else in the file is styled by hand. Every glyph goes through the Icon wrapper, each icon chosen for its
// meaning so an icon set can draw it; directional icons mirror under RTL;
// the images are sample fixtures a copy replaces with its own.

'use client';

import {useState} from 'react';
import {
  Layout,
  LayoutContent,
  Section,
  VStack,
  HStack,
  StackItem,
} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading, useTruncation} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {Divider} from '@astryxdesign/core/Divider';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Link} from '@astryxdesign/core/Link';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Slider} from '@astryxdesign/core/Slider';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Collapsible, CollapsibleGroup} from '@astryxdesign/core/Collapsible';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Carousel} from '@astryxdesign/core/Carousel';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {useToast} from '@astryxdesign/core/Toast';
import {useAnnounce, useClipboard} from '@astryxdesign/core/hooks';
import {rtlStyles} from '@astryxdesign/core/utils';
import * as stylex from '@stylexjs/stylex';

import {
  PlayIcon,
  CheckIcon,
  StarIcon,
  ClockIcon,
  UsersIcon,
  GlobeIcon,
  BoltIcon,
  ArrowRightIcon,
  BookIcon,
  HeartIcon,
  ShareIcon,
  SearchIcon,
  ChevronRightIcon,
} from '@astryxdesign/template-icons';
import {
  StarIcon as StarIconSolid,
  HeartIcon as HeartIconSolid,
} from '@astryxdesign/template-icons/24/solid';

// Custom styling: the sticky rail, because Astryx layout primitives expose no
// sticky prop yet and a rail that scrolls away stops being the rail; one width
// for the rating counts; a size container so the next-course cards size from
// their rail; and the lesson rows' title widths.

// A lesson row stays on one line while its title column keeps this much
// room, and stacks once larger text would squeeze it narrower.
const lessonStyles = stylex.create({
  main: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '12rem',
  },
  title: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '6rem',
  },
});

const railStyles = stylex.create({
  sticky: {
    position: 'sticky',
    top: 'var(--spacing-8)',
    alignSelf: 'start',
  },
  // One width for every star count keeps each rating's track the same length.
  starCount: {
    minWidth: '4ch',
    textAlign: 'end',
  },
  // Lets the related-course cards size from the rail they sit in.
  relatedRail: {
    containerType: 'inline-size',
  },
});

const COURSE = {
  title: 'Applied AI: Build with Language Models',
  level: 'Intermediate',
  language: 'English',
  rating: 4.8,
  ratingCount: 1284,
  learnerCount: '12,840',
  lessonCount: 13,
  runtime: '4h 07m',
  price: 89,
  compareAt: 129,
  about:
    'Most courses show you what a model can do. This one makes you build the three features every product team is asked for — retrieval that answers the right question, output you can hand to other code, and an evaluation harness that catches regressions before your users do. Every module ends in something that runs; the reviewed project is a working extraction pipeline you can adapt.',
  skills: [
    'Retrieval-augmented generation',
    'Structured output',
    'Evaluation harnesses',
    'Prompt design',
    'Vector search',
  ],
};
const INSTRUCTOR = {
  name: 'Gabriela Fernández',
  role: 'Applied AI engineer, formerly search infrastructure',
  portrait: '/template-assets/DATA-Gabriela-Fernandez.png',
  learners: '12,840',
  courses: '4',
  rating: '4.9',
  credentials: [
    '9 years in search',
    'Shipped this pipeline twice',
    'Reviews every project',
  ],
  bio: 'Gabriela spent nine years building retrieval systems at scale before language models landed on her desk. She has shipped the exact pipeline this course teaches — twice, in production, with the scars to prove which parts matter.',
};
type Lesson = {
  title: string;
  duration: string;
  badge?: 'Preview' | 'Project';
};
type CourseModule = {
  id: string;
  title: string;
  meta: string;
  lessons: Lesson[];
};
const MODULES: CourseModule[] = [
  {
    id: 'foundations',
    title: 'Foundations and tooling',
    meta: '3 lessons · 48 min',
    lessons: [
      {
        title: 'What a language model can and cannot promise',
        duration: '12 min',
        badge: 'Preview',
      },
      {
        title: 'The working setup: SDK, keys, and a scratchpad',
        duration: '18 min',
        badge: 'Preview',
      },
      {
        title: 'Tokens, temperature, and the cost dial',
        duration: '18 min',
        badge: 'Preview',
      },
    ],
  },
  {
    id: 'retrieval',
    title: 'Retrieval that answers the question',
    meta: '4 lessons · 76 min',
    lessons: [
      {
        title: 'Chunking strategies that survive real documents',
        duration: '21 min',
      },
      {title: 'Vector search from first principles', duration: '19 min'},
      {title: 'Rerankers and the relevance ceiling', duration: '18 min'},
      {title: 'When the model should say it found nothing', duration: '18 min'},
    ],
  },
  {
    id: 'output',
    title: 'Structured output you can hand to code',
    meta: '3 lessons · 64 min',
    lessons: [
      {title: 'Schemas as contracts, not suggestions', duration: '22 min'},
      {title: 'Validation, repair, and retry loops', duration: '21 min'},
      {title: 'Streaming partial results into a UI', duration: '21 min'},
    ],
  },
  {
    id: 'evaluation',
    title: 'The evaluation harness',
    meta: '3 lessons · 59 min',
    lessons: [
      {title: 'Golden sets and where they come from', duration: '20 min'},
      {title: 'Scoring retrieval and generation apart', duration: '19 min'},
      {title: 'Regression gates in continuous integration', duration: '20 min'},
    ],
  },
  {
    id: 'project',
    title: 'Ship it: the reviewed project',
    meta: '1 project · review included',
    lessons: [
      {
        title: 'Build the extraction pipeline end to end',
        duration: 'Project',
        badge: 'Project',
      },
    ],
  },
];
const INCLUDES = [
  'Lifetime access to 13 lessons and all future revisions',
  'The reviewed project: a working extraction pipeline',
  'A graded certificate of completion',
  'Offline downloads for every lesson',
];
const COHORTS = [
  {
    id: 'march',
    date: 'Cohort of March 10',
    detail: 'Live reviews · 14 seats left',
  },
  {
    id: 'april',
    date: 'Cohort of April 7',
    detail: 'Live reviews · 6 seats left',
  },
];
const COHORT_START = new Date('2026-03-02T00:00:00');
const TOTAL_HOURS = 42;
const PACE_MIN = 2;
const PACE_MAX = 12;

const fmt = (n: number) => `$${n.toFixed(0)}`;
const finishFrom = (pace: number) => {
  const weeks = Math.max(1, Math.ceil(TOTAL_HOURS / pace));
  const finish = new Date(COHORT_START);
  finish.setDate(finish.getDate() + weeks * 7);
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} · finish around ${finish.toLocaleDateString(
    'en-US',
    {month: 'short', day: 'numeric'},
  )}`;
};
const REVIEWS = [
  {
    name: 'Drew Young',
    avatar: '/template-assets/DATA-Drew-Young.png',
    date: 'Reviewed 2 weeks ago',
    rating: 5,
    body: 'The evaluation module alone is worth the price. I walked in with a half-working RAG demo and walked out with a harness that caught two regressions in our first sprint after launch.',
    helpful: 41,
  },
  {
    name: 'Jihoo Song',
    avatar: '/template-assets/DATA-Jihoo-Song.png',
    date: 'Reviewed a month ago',
    rating: 5,
    body: 'Gabriela explains rerankers better than the papers do. The chunking lesson changed how our team splits documentation, and the project review was concrete, not rubber-stamp.',
    helpful: 28,
  },
  {
    name: 'Ana Thomas',
    avatar: '/template-assets/DATA-Ana-Thomas.png',
    date: 'Reviewed 2 months ago',
    rating: 4,
    body: 'Dense but fair. I wanted more on fine-tuning and got none — the course is honest about scoping to what ships. The structured-output lessons replaced three fragile regex pipelines of mine.',
    helpful: 19,
  },
  {
    name: 'Pablo Morales',
    avatar: '/template-assets/DATA-Pablo-Morales.png',
    date: 'Reviewed 3 months ago',
    rating: 5,
    body: 'I have taken four applied-AI courses this year and finished one. This is the one. Every module ends in something that runs, exactly as promised, and the finish-date picker kept me honest about pacing.',
    helpful: 33,
  },
];
const ASPECTS = [
  {label: 'Content depth', score: 4.9},
  {label: 'Practical exercises', score: 4.8},
  {label: 'Instructor clarity', score: 4.9},
  {label: 'Pacing', score: 4.6},
  {label: 'Materials and project', score: 4.7},
  {label: 'Community support', score: 4.5},
];
const FAQS = [
  {
    q: 'Do I need production access to a language model?',
    a: 'No. Every exercise runs on a free-tier API key, and the project review accepts either the free tier or a local model. The course states where results differ between them.',
  },
  {
    q: 'How long do I have access?',
    a: 'Access is lifetime, including every future revision of the lessons. When the tooling shifts — and it will — the affected lessons are re-recorded rather than patched with errata.',
  },
  {
    q: 'What if the course is not right for me?',
    a: 'Every purchase carries a 30-day money-back guarantee, no questions and no forms beyond one click. Certificates already issued are yours to keep.',
  },
  {
    q: 'Is there a certificate?',
    a: 'Yes — a graded certificate issued when the reviewed project passes. It lists the pipeline you built, not just attendance.',
  },
];
const FACTS = [
  {icon: ClockIcon, label: COURSE.runtime, detail: 'self-paced'},
  {
    icon: BookIcon,
    label: `${COURSE.lessonCount} lessons`,
    detail: 'video, text and PDF',
  },
  {icon: GlobeIcon, label: COURSE.language, detail: 'with English captions'},
  {icon: BoltIcon, label: 'Self-paced or cohort', detail: 'you set the pace'},
];
// The dialog lists the syllabus's preview lessons, so the badges are the
// single source of truth and the copy cannot drift from them.
const PREVIEW_LESSONS = MODULES.flatMap(module =>
  module.lessons
    .filter(lesson => lesson.badge === 'Preview')
    .map(lesson => ({
      title: lesson.title,
      length: lesson.duration,
      note: 'Free preview',
    })),
);
// The copy counts that list rather than naming a fixed number, and it
// says "the preview lessons" rather than "the first lessons", so it stays
// true when a copy badges a lesson further down the syllabus. The noun
// agrees with the count, so a copy that badges a single lesson reads
// "one preview lesson" and not "one preview lessons".
function previewLessons(count: number): string {
  if (count === 1) {
    return 'one preview lesson';
  }
  if (count === 2) {
    return 'two preview lessons';
  }
  if (count === 3) {
    return 'three preview lessons';
  }
  return `${count} preview lessons`;
}

// The poster line opens the phrase, so it carries the capital.
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
const STAR_COUNTS = [
  {stars: 5, count: 1042},
  {stars: 4, count: 186},
  {stars: 3, count: 38},
  {stars: 2, count: 12},
  {stars: 1, count: 6},
];
const RELATED = [
  {
    topic: 'Evaluation',
    title: 'Evaluation suites that catch regressions',
    teacher: 'Gabriela Fernández',
    rating: '4.9',
    price: 89,
  },
  {
    topic: 'Retrieval',
    title: 'Dense retrieval for long documents',
    teacher: 'Priya Raman',
    rating: '4.7',
    price: 69,
  },
  {
    topic: 'Tooling',
    title: 'A reproducible developer setup',
    teacher: 'Tomas Beck',
    rating: '4.6',
    price: 49,
  },
  {
    topic: 'Prompting',
    title: 'Prompt design that survives production',
    teacher: 'Ines Vogel',
    rating: '4.8',
    price: 59,
  },
];

function StarRating({rating, count}: {rating: number; count?: number}) {
  const filled = Math.round(rating);
  const empty = 5 - filled;

  return (
    <HStack gap={1} vAlign="center">
      {Array.from({length: filled}, (_, i) => (
        <Icon key={`full-${i}`} icon={StarIconSolid} size="sm" />
      ))}
      {Array.from({length: empty}, (_, i) => (
        <Icon key={`empty-${i}`} icon={StarIcon} size="sm" />
      ))}
      {count === undefined && (
        <VisuallyHidden>{`Rated ${rating} out of 5`}</VisuallyHidden>
      )}
      {count !== undefined && (
        <Text type="body" color="secondary">
          {rating} ({count.toLocaleString('en-US')})
        </Text>
      )}
    </HStack>
  );
}
function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
      <Heading level={2}>{title}</Heading>
      {action}
    </HStack>
  );
}
function AboutSection() {
  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader title="About this course" />
        <Text type="body">{COURSE.about}</Text>
        <VStack gap={2}>
          <Text type="label">Skills you practice</Text>
          <HStack gap={2} wrap="wrap">
            {COURSE.skills.map(skill => (
              <Badge key={skill} label={skill} />
            ))}
          </HStack>
        </VStack>
      </VStack>
    </Section>
  );
}
function CourseHead() {
  const [saved, setSaved] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const {copy, isCopied} = useClipboard({announce: 'Link copied'});
  const shareHref =
    typeof window === 'undefined'
      ? ''
      : new URL('/courses/applied-ai', window.location.origin).toString();

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
          <HStack gap={2} vAlign="center">
            <Badge variant="warning" label="Bestseller" />
            <Badge label={COURSE.level} />
          </HStack>
          <HStack gap={2} vAlign="center">
            <ToggleButton
              label="Save"
              size="sm"
              isPressed={saved}
              onPressedChange={setSaved}
              icon={<Icon icon={HeartIcon} size="sm" />}
              pressedIcon={<Icon icon={HeartIconSolid} size="sm" />}
            />
            <Button
              label={isCopied ? 'Link copied' : 'Share'}
              variant="ghost"
              size="sm"
              icon={<Icon icon={ShareIcon} size="sm" />}
              onClick={() => void copy(shareHref)}
            />
          </HStack>
        </HStack>
        <Heading level={1} maxLines={3}>
          {COURSE.title}
        </Heading>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <StarRating rating={COURSE.rating} count={COURSE.ratingCount} />
          <Text type="body" color="secondary">
            · {COURSE.learnerCount} learners
          </Text>
        </HStack>
      </VStack>

      <HStack gap={3} vAlign="center" wrap="wrap">
        <Avatar name={INSTRUCTOR.name} src={INSTRUCTOR.portrait} size="md" />
        <VStack gap={1}>
          <Text type="body" weight="bold">
            {INSTRUCTOR.name}
          </Text>
          <Text type="supporting" color="secondary">
            {INSTRUCTOR.role}
          </Text>
        </VStack>
      </HStack>

      <Grid columns={{minWidth: 180, repeat: 'fit'}} gap={3}>
        {FACTS.map(fact => (
          <Card key={fact.detail} padding={3}>
            <HStack gap={2} vAlign="center">
              <Icon icon={fact.icon} size="sm" />
              <VStack gap={1}>
                <Text type="body" weight="bold">
                  {fact.label}
                </Text>
                <Text type="supporting" color="secondary">
                  {fact.detail}
                </Text>
              </VStack>
            </HStack>
          </Card>
        ))}
      </Grid>

      <VStack gap={3}>
        <AspectRatio ratio={16 / 9} fit="cover">
          <img
            src="/template-assets/light-working-horizontal-1.png"
            alt="Course preview: a learner laughing as she works on a tablet at a wooden table"
          />
        </AspectRatio>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Button
            label="See the preview lessons"
            variant="secondary"
            icon={<Icon icon={BookIcon} size="sm" />}
            onClick={() => setPreviewOpen(true)}
          />
          <Text type="supporting" color="secondary">
            {`${capitalize(previewLessons(PREVIEW_LESSONS.length))} · no card needed`}
          </Text>
        </HStack>
      </VStack>

      <Dialog
        isOpen={previewOpen}
        onOpenChange={setPreviewOpen}
        purpose="info"
        variant="fullscreen">
        <Layout
          header={
            <DialogHeader
              title="Preview lessons"
              subtitle={`The ${previewLessons(PREVIEW_LESSONS.length)} ${
                PREVIEW_LESSONS.length === 1 ? 'is' : 'are'
              } free — no card needed.`}
              hasDivider
              onOpenChange={setPreviewOpen}
            />
          }
          content={
            <LayoutContent padding={4}>
              <VStack gap={3}>
                {PREVIEW_LESSONS.map(lesson => (
                  <Card key={lesson.title} padding={4}>
                    <HStack
                      gap={3}
                      vAlign="center"
                      hAlign="between"
                      wrap="wrap">
                      <HStack gap={2} vAlign="center">
                        <Icon icon={PlayIcon} size="sm" />
                        <Text type="body">{lesson.title}</Text>
                      </HStack>
                      <HStack gap={2} vAlign="center">
                        <Badge label={lesson.note} />
                        <Text type="supporting" color="secondary">
                          {lesson.length}
                        </Text>
                      </HStack>
                    </HStack>
                  </Card>
                ))}
              </VStack>
            </LayoutContent>
          }
        />
      </Dialog>
    </VStack>
  );
}
function SyllabusSection() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string[]>([MODULES[0].id]);
  const announce = useAnnounce({hasReplace: true});
  const fold = (value: string) => value.toLowerCase();
  const needle = fold(query.trim());
  // One match helper: a lesson matches when its title carries the text.
  const matches = (lesson: Lesson, text: string) =>
    fold(lesson.title).includes(text);
  const modules = MODULES.filter(module =>
    module.lessons.some(lesson => matches(lesson, needle)),
  );

  // The search owns the result count. A hit opens the module that holds it,
  // and an open module lists only the matching lessons, so what shows is
  // what the count says. Core `useAnnounce` speaks the count, so the page
  // carries no live region.
  const handleQueryChange = (value: string) => {
    const next = fold(value.trim());
    setQuery(value);
    if (!next) {
      // Clearing the query removes "No lessons match …" and brings every
      // module back, so the restored syllabus is announced — the same words
      // the section header shows.
      announce(
        `${MODULES.length} modules · ${COURSE.lessonCount} ${
          COURSE.lessonCount === 1 ? 'lesson' : 'lessons'
        }`,
      );
      setOpen([MODULES[0].id]);
      return;
    }
    const hits = MODULES.filter(module =>
      module.lessons.some(lesson => matches(lesson, next)),
    );
    setOpen(hits.map(module => module.id));
    const count = hits.reduce(
      (total, module) =>
        total + module.lessons.filter(lesson => matches(lesson, next)).length,
      0,
    );
    announce(
      count === 0
        ? `No lessons match “${value.trim()}”`
        : `${count} ${
            count === 1 ? 'lesson matches' : 'lessons match'
          } “${value.trim()}”`,
    );
  };

  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader
          title="Syllabus"
          action={
            <Text type="supporting" color="secondary">
              {MODULES.length} modules · {COURSE.lessonCount} lessons
            </Text>
          }
        />
        <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
          <StackItem size="fill">
            <TextInput
              label="Search lessons"
              isLabelHidden
              size="md"
              width="100%"
              placeholder="Search lessons"
              value={query}
              onChange={handleQueryChange}
              hasClear
              startIcon={<Icon icon={SearchIcon} size="sm" />}
            />
          </StackItem>
          <Button
            label="Open every module"
            variant="ghost"
            size="sm"
            onClick={() => setOpen(MODULES.map(module => module.id))}
          />
        </HStack>
        <CollapsibleGroup
          type="multiple"
          value={open}
          onChange={value =>
            setOpen(Array.isArray(value) ? value : value ? [value] : [])
          }>
          {modules.map(module => (
            <Collapsible
              key={module.id}
              value={module.id}
              trigger={
                <VStack gap={1}>
                  <Text type="large" weight="bold">
                    {module.title}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {module.meta}
                  </Text>
                </VStack>
              }>
              <VStack gap={2}>
                {module.lessons
                  .filter(lesson => !needle || matches(lesson, needle))
                  .map(lesson => (
                    <HStack
                      key={lesson.title}
                      gap={2}
                      vAlign="center"
                      hAlign="between"
                      wrap="wrap">
                      <StackItem xstyle={lessonStyles.main}>
                        <HStack gap={2} vAlign="center">
                          <Icon icon={PlayIcon} size="sm" />
                          <HStack gap={2} vAlign="center" wrap="wrap">
                            <StackItem xstyle={lessonStyles.title}>
                              <Text type="body">{lesson.title}</Text>
                            </StackItem>
                            {lesson.badge && (
                              <StackItem>
                                <Badge
                                  label={lesson.badge}
                                  variant={
                                    lesson.badge === 'Project'
                                      ? 'warning'
                                      : 'info'
                                  }
                                />
                              </StackItem>
                            )}
                          </HStack>
                        </HStack>
                      </StackItem>
                      <Text
                        type="supporting"
                        color="secondary"
                        textWrap="nowrap">
                        {lesson.duration}
                      </Text>
                    </HStack>
                  ))}
              </VStack>
            </Collapsible>
          ))}
        </CollapsibleGroup>
        {modules.length === 0 ? (
          <Text type="body" color="secondary">
            No lessons match “{query.trim()}”
          </Text>
        ) : null}
      </VStack>
    </Section>
  );
}
function InstructorSection() {
  const showToast = useToast();
  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader title="Your instructor" />
        <Card padding={5}>
          <VStack gap={4}>
            <HStack gap={4} vAlign="start" wrap="wrap">
              <Avatar
                name={INSTRUCTOR.name}
                src={INSTRUCTOR.portrait}
                size="xl"
                tooltip={false}
              />
              <StackItem size="fill">
                <VStack gap={1}>
                  <Text type="large" weight="bold">
                    {INSTRUCTOR.name}
                  </Text>
                  <Text type="body" color="secondary">
                    {INSTRUCTOR.role}
                  </Text>
                  <HStack gap={2} wrap="wrap">
                    {INSTRUCTOR.credentials.map(credential => (
                      <Badge key={credential} label={credential} />
                    ))}
                  </HStack>
                </VStack>
              </StackItem>
            </HStack>
            <HStack gap={5} vAlign="center" wrap="wrap">
              <HStack gap={1} vAlign="center">
                <Icon icon={UsersIcon} size="sm" />
                <Text type="body" color="secondary">
                  {INSTRUCTOR.learners} learners
                </Text>
              </HStack>
              <HStack gap={1} vAlign="center">
                <Icon icon={BookIcon} size="sm" />
                <Text type="body" color="secondary">
                  {INSTRUCTOR.courses} courses
                </Text>
              </HStack>
              <HStack gap={1} vAlign="center">
                <Icon icon={StarIcon} size="sm" />
                <Text type="body" color="secondary">
                  {INSTRUCTOR.rating} instructor rating
                </Text>
              </HStack>
            </HStack>
            <Text type="body">{INSTRUCTOR.bio}</Text>
            <HStack gap={2}>
              <Button
                label="View full profile"
                onClick={() =>
                  // Demo only: replace this toast with the call that performs the action.
                  showToast({
                    body: 'Demo: the instructor profile would open here',
                    uniqueID: 'profile',
                  })
                }
              />
              <Button
                label="Follow"
                variant="ghost"
                onClick={() =>
                  // Demo only: replace this toast with the call that performs the action.
                  showToast({
                    body: 'Demo: you would follow the instructor here',
                    uniqueID: 'follow',
                  })
                }
              />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    </Section>
  );
}
function CoversSection() {
  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader title="What the price covers" />
        <Card padding={5}>
          <VStack gap={3}>
            {INCLUDES.map(item => (
              <HStack key={item} gap={2} vAlign="start">
                <Icon icon={CheckIcon} size="sm" />
                <Text type="body">{item}</Text>
              </HStack>
            ))}
          </VStack>
        </Card>
      </VStack>
    </Section>
  );
}
function EnrollRail() {
  const showToast = useToast();
  const [mode, setMode] = useState('self-paced');
  const [pace, setPace] = useState(7);
  const [cohort, setCohort] = useState(COHORTS[0].id);

  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={1}>
          <HStack gap={2} vAlign="center">
            <Text type="display-3">{fmt(COURSE.price)}</Text>
            <Text type="body" color="secondary" hasStrikethrough>
              {fmt(COURSE.compareAt)}
            </Text>
            <Badge variant="error" label="Sale" />
          </HStack>
          <Text type="supporting" color="secondary">
            One-time purchase · yours to keep
          </Text>
        </VStack>
        <VStack gap={2}>
          <Button
            label="Enroll now"
            variant="primary"
            size="lg"
            icon={
              <Icon icon={ArrowRightIcon} size="sm" xstyle={rtlStyles.mirror} />
            }
            onClick={() =>
              // Demo only: replace this toast with the call that performs the action.
              showToast({
                body: 'Demo: enrollment would start here',
                uniqueID: 'enroll',
              })
            }
          />
          <Button
            label="Start lesson one free"
            size="lg"
            icon={<Icon icon={PlayIcon} size="sm" />}
            onClick={() =>
              // Demo only: replace this toast with the call that performs the action.
              showToast({
                body: 'Demo: lesson one would play here',
                uniqueID: 'lesson-one',
              })
            }
          />
        </VStack>
        <Text type="supporting" color="secondary">
          30-day money-back guarantee
        </Text>
        <Divider />
        <VStack gap={3}>
          <Text type="label">Start</Text>
          <SegmentedControl value={mode} onChange={setMode} label="Start mode">
            <SegmentedControlItem value="self-paced" label="Self-paced" />
            <SegmentedControlItem value="cohort" label="Cohort" />
          </SegmentedControl>
          {mode === 'self-paced' ? (
            <VStack gap={2}>
              <Slider
                label="Weekly pace"
                value={pace}
                onChange={setPace}
                min={PACE_MIN}
                max={PACE_MAX}
                marks={[{value: PACE_MIN}, {value: PACE_MAX}]}
                formatValue={(value: number) => `${value} h/week`}
              />
              <Text type="supporting" color="secondary">
                At {pace} h/week — {finishFrom(pace)}
              </Text>
            </VStack>
          ) : (
            <RadioList label="Cohort start" value={cohort} onChange={setCohort}>
              {COHORTS.map(option => (
                <RadioListItem
                  key={option.id}
                  value={option.id}
                  label={option.date}
                  description={option.detail}
                />
              ))}
            </RadioList>
          )}
        </VStack>
      </VStack>
    </Card>
  );
}
function ReviewBody({body}: {body: string}) {
  const [open, setOpen] = useState(false);
  const clamped = !open;
  const truncation = useTruncation({maxLines: clamped ? 4 : 0});

  return (
    <VStack gap={2}>
      <Text
        type="body"
        maxLines={clamped ? 4 : undefined}
        hasTruncateTooltip={false}
        ref={truncation.ref}>
        {body}
      </Text>
      {(truncation.isTruncated || open) && (
        <Button
          label={open ? 'Show less' : 'Show more'}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(value => !value)}
        />
      )}
    </VStack>
  );
}
function ReviewCard({review}: {review: (typeof REVIEWS)[number]}) {
  const showToast = useToast();
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center">
          <Avatar
            name={review.name}
            src={review.avatar}
            size="sm"
            tooltip={false}
          />
          <VStack gap={1}>
            <Text type="body" weight="bold">
              {review.name}
            </Text>
            <Text type="supporting" color="secondary">
              {review.date}
            </Text>
          </VStack>
        </HStack>
        <StarRating rating={review.rating} />
        <ReviewBody body={review.body} />
        <HStack gap={2} vAlign="center">
          <Button
            label={`Helpful (${review.helpful})`}
            variant="ghost"
            size="sm"
            icon={<Icon icon={CheckIcon} size="xsm" />}
            onClick={() =>
              // Demo only: replace this toast with the call that performs the action.
              showToast({
                body: 'Demo: your vote would be counted here',
                uniqueID: `helpful-${review.name}`,
              })
            }
          />
        </HStack>
      </VStack>
    </Card>
  );
}
function ReviewsSection() {
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState('all');
  const [sort, setSort] = useState('recent');
  const announce = useAnnounce({hasReplace: true});
  const fold = (value: string) => value.toLowerCase();
  const needle = fold(query.trim());
  // One match helper for both filters: a review stays in the list when it
  // matches the text query and the rating.
  const matchReviews = (text: string, ratingValue: string) =>
    REVIEWS.filter(review => {
      const matchesText = !text || fold(review.body).includes(text);
      const matchesRating =
        ratingValue === 'all' || review.rating === Number(ratingValue);
      return matchesText && matchesRating;
    });
  const filtered = matchReviews(needle, rating);
  // REVIEWS is authored newest-first, so "Newest" keeps the array order and
  // only "Helpful" reorders it.
  const shown =
    sort === 'helpful'
      ? [...filtered].sort((a, b) => b.helpful - a.helpful)
      : filtered;

  // Core `useAnnounce` speaks the result count, so the page carries no live
  // region of its own.
  const handleQueryChange = (value: string) => {
    const next = fold(value.trim());
    setQuery(value);
    if (!next) {
      // Clearing the query swaps "No reviews match …" for the rating's own
      // result, so that result is announced too.
      const count = matchReviews('', rating).length;
      announce(
        count === 0
          ? 'No reviews carry this rating'
          : `${count} ${count === 1 ? 'review' : 'reviews'}`,
      );
      return;
    }
    const count = matchReviews(next, rating).length;
    announce(
      count === 0
        ? `No reviews match “${value.trim()}”`
        : `${count} ${
            count === 1 ? 'review matches' : 'reviews match'
          } “${value.trim()}”`,
    );
  };

  // The rating control filters the same search, so it announces the same
  // count. With no query the visible message is the rating one, so the
  // announcement says the same thing.
  const handleRatingChange = (value: string) => {
    setRating(value);
    const count = matchReviews(needle, value).length;
    if (needle) {
      announce(
        count === 0
          ? `No reviews match “${query.trim()}”`
          : `${count} ${
              count === 1 ? 'review matches' : 'reviews match'
            } “${query.trim()}”`,
      );
      return;
    }
    announce(
      count === 0
        ? 'No reviews carry this rating'
        : `${count} ${count === 1 ? 'review' : 'reviews'}`,
    );
  };

  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader
          title="Reviews"
          action={
            <Link href="#" type="supporting" color="secondary">
              How reviews work
            </Link>
          }
        />
        <Grid columns={{minWidth: 280, repeat: 'fit'}} gap={4}>
          <Card padding={5}>
            <VStack gap={3}>
              <HStack gap={2} vAlign="center">
                <Text type="display-3">{COURSE.rating}</Text>
                <StarRating rating={COURSE.rating} />
              </HStack>
              <Text type="supporting" color="secondary">
                {COURSE.ratingCount.toLocaleString('en-US')} reviews
              </Text>
              <VStack gap={2}>
                {STAR_COUNTS.map(row => (
                  <HStack key={row.stars} gap={2} vAlign="center">
                    <HStack gap={1} vAlign="center">
                      <Text type="supporting" color="secondary">
                        {row.stars}
                      </Text>
                      <Icon icon={StarIconSolid} size="xsm" />
                    </HStack>
                    <StackItem size="fill">
                      <ProgressBar
                        label={`${row.stars} ${row.stars === 1 ? 'star' : 'stars'}`}
                        isLabelHidden
                        value={(row.count / COURSE.ratingCount) * 100}
                      />
                    </StackItem>
                    <Text
                      type="supporting"
                      color="secondary"
                      xstyle={railStyles.starCount}>
                      {row.count}
                    </Text>
                  </HStack>
                ))}
              </VStack>
            </VStack>
          </Card>
          <Card padding={5}>
            <VStack gap={3}>
              <Text type="label">What learners rate</Text>
              <Grid columns={{minWidth: 140, repeat: 'fit'}} gap={3}>
                {ASPECTS.map(aspect => (
                  <VStack key={aspect.label} gap={1}>
                    <Text type="supporting" color="secondary">
                      {aspect.label}
                    </Text>
                    <Text type="large" weight="bold">
                      {aspect.score.toFixed(1)}
                    </Text>
                  </VStack>
                ))}
              </Grid>
            </VStack>
          </Card>
        </Grid>
        <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
          <StackItem>
            <TextInput
              label="Search reviews"
              isLabelHidden
              size="md"
              width={200}
              placeholder="Search reviews"
              value={query}
              onChange={handleQueryChange}
              hasClear
              startIcon={<Icon icon={SearchIcon} size="sm" />}
            />
          </StackItem>
          <SegmentedControl
            value={rating}
            onChange={handleRatingChange}
            label="Rating">
            <SegmentedControlItem value="all" label="All" />
            <SegmentedControlItem value="5" label="5 star" />
            <SegmentedControlItem value="4" label="4 star" />
          </SegmentedControl>
          <SegmentedControl value={sort} onChange={setSort} label="Sort">
            <SegmentedControlItem value="recent" label="Newest" />
            <SegmentedControlItem value="helpful" label="Helpful" />
          </SegmentedControl>
        </HStack>
        {shown.length === 0 ? (
          <Text type="body" color="secondary">
            {needle
              ? `No reviews match “${query.trim()}”`
              : 'No reviews carry this rating'}
          </Text>
        ) : (
          <Grid columns={{minWidth: 280, max: 4, repeat: 'fit'}} gap={4}>
            {shown.map(review => (
              <ReviewCard key={review.name} review={review} />
            ))}
          </Grid>
        )}
      </VStack>
    </Section>
  );
}
function RelatedRail() {
  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader
          title="Next courses"
          action={
            <Link href="#" type="supporting" color="secondary">
              Browse all
            </Link>
          }
        />
        <Carousel
          hasSnap
          hasEdgeFade
          gap={3}
          aria-label="More courses"
          xstyle={railStyles.relatedRail}>
          {RELATED.map(course => (
            // A slide sizes to its content, so a long title would make the
            // card wider than a phone's rail. A set width keeps the card and
            // its price inside the rail; a longer title ends in an ellipsis
            // after two lines.
            <Card key={course.title} padding={4} width="min(18rem, 100cqw)">
              <VStack gap={2}>
                <Badge label={course.topic} />
                <Text type="large" weight="bold" maxLines={2}>
                  {course.title}
                </Text>
                <Text type="supporting" color="secondary">
                  {course.teacher}
                </Text>
                <HStack gap={2} vAlign="center" hAlign="between">
                  <HStack gap={1} vAlign="center">
                    <Icon icon={StarIcon} size="sm" />
                    <Text type="supporting" color="secondary">
                      {course.rating}
                    </Text>
                  </HStack>
                  <Text type="body" weight="bold">
                    {fmt(course.price)}
                  </Text>
                </HStack>
              </VStack>
            </Card>
          ))}
        </Carousel>
      </VStack>
    </Section>
  );
}
function FaqSection() {
  return (
    <Section padding={6}>
      <VStack gap={4}>
        <SectionHeader title="Common questions" />
        <CollapsibleGroup type="single" defaultValue={FAQS[0].q}>
          {FAQS.map((faq, index) => (
            <Collapsible
              key={faq.q}
              value={faq.q}
              trigger={
                <HStack gap={3} vAlign="center">
                  <StackItem>
                    <Badge label={String(index + 1)} />
                  </StackItem>
                  <Text type="large" weight="bold">
                    {faq.q}
                  </Text>
                </HStack>
              }>
              <Text type="body">{faq.a}</Text>
            </Collapsible>
          ))}
        </CollapsibleGroup>
      </VStack>
    </Section>
  );
}
function ClosingBand() {
  const showToast = useToast();
  return (
    <Section padding={6}>
      <Card padding={6}>
        <Grid columns={{minWidth: 280, repeat: 'fit'}} gap={6}>
          <VStack gap={4}>
            <Badge label="Start tonight" />
            <Heading level={2}>
              Watch lesson one tonight. Decide in the morning.
            </Heading>
            <Text type="body" color="secondary">
              {`The ${previewLessons(PREVIEW_LESSONS.length)} ${
                PREVIEW_LESSONS.length === 1 ? 'is' : 'are'
              } free, the project ships with your enrolment, and the first cohort starts in March.`}
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button
                label="Start lesson one free"
                variant="primary"
                size="lg"
                icon={<Icon icon={PlayIcon} size="sm" />}
                onClick={() =>
                  // Demo only: replace this toast with the call that performs the action.
                  showToast({
                    body: 'Demo: lesson one would play here',
                    uniqueID: 'closing-lesson-one',
                  })
                }
              />
              <Button
                label="Apply to teach"
                variant="secondary"
                size="lg"
                icon={
                  <Icon
                    icon={ChevronRightIcon}
                    size="sm"
                    xstyle={rtlStyles.mirror}
                  />
                }
                onClick={() =>
                  // Demo only: replace this toast with the call that performs the action.
                  showToast({
                    body: 'Demo: the teaching application would open here',
                    uniqueID: 'closing-teach',
                  })
                }
              />
            </HStack>
          </VStack>
          <AspectRatio ratio={4 / 3} fit="cover">
            <img
              src="/template-assets/colorful-working-horizontal-1.png"
              alt="An open-plan office with people working at laptops"
            />
          </AspectRatio>
        </Grid>
      </Card>
    </Section>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function CourseDetailTemplate() {
  return (
    <Layout
      height="fill"
      contentWidth={1200}
      content={
        <LayoutContent role="main" padding={6}>
          <VStack gap={6}>
            <Grid columns={{minWidth: 320, max: 2, repeat: 'fit'}} gap={6}>
              <VStack gap={4}>
                <CourseHead />
                <AboutSection />
                <SyllabusSection />
                <InstructorSection />
                <CoversSection />
                <ReviewsSection />
              </VStack>
              <VStack gap={4} xstyle={railStyles.sticky}>
                <EnrollRail />
              </VStack>
            </Grid>
            <RelatedRail />
            <FaqSection />
            <ClosingBand />
          </VStack>
        </LayoutContent>
      }
    />
  );
}
