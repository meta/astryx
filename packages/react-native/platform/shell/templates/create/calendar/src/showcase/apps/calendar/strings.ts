// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Calendar app's own words (owned by this folder's builder). Templates fill with the library's `formatMessage`.
// Visible words stay short (the layout carries the meaning); accessibility labels and hints keep the full sentences.
export const STRINGS = {
  name: 'Calendar',
  description: 'Month, week, day and list views, with event editing',

  // Top bar and views
  calendar: 'Calendar',
  today: 'Today',
  goToToday: 'Go to today',
  searchHint: 'Searches event titles, places, notes and people',
  newEvent: 'New Event',
  newEventHint: 'Opens a new event at the selected day',
  views: 'View',
  viewDay: 'Day',
  viewWeek: 'Week',
  viewMonth: 'Month',
  viewList: 'List',

  // Day and week
  allDay: 'All-day',
  timeGrid: 'Schedule for {date}',
  weekGrid: 'Week of {date}',
  weekDays: 'Days of the week',
  emptySlot: 'New event at {time}',
  emptySlotHint: 'Opens a new event starting at this time',
  now: 'Now, {time}',
  /** The 12 PM hour line, as iOS Calendar labels it (12-hour English clocks only). */
  noon: 'Noon',
  previousDay: 'Previous day',
  nextDay: 'Next day',
  previousWeek: 'Previous week',
  nextWeek: 'Next week',
  daySwipeHint: 'Swipe left or right for another day',

  // Month and list
  noEvents: 'No events',
  dayEvents: 'Events on {date}',
  eventLabel: '{title}, {when}',
  eventLabelAt: '{title}, {when}, {location}',
  timeRange: '{start} – {end}',
  timeRangeSpoken: '{start} to {end}',
  allDaySpoken: 'all day',
  repeats: 'repeats {repeat}',

  // Detail
  event: 'Event',
  edit: 'Edit',
  location: 'Location',
  notes: 'Notes',
  attendees: 'Invitees',
  calendarField: 'Calendar',
  repeat: 'Repeat',
  alert: 'Alert',
  organizer: 'Organizer',
  accepted: 'Accepted',
  maybe: 'Maybe',
  declined: 'Declined',
  pending: 'Awaiting reply',
  deleteEvent: 'Delete Event',
  deleteThis: 'Delete This Event Only',
  deleteAll: 'Delete All Events',
  deleteRepeatingTitle: 'This is a repeating event.',
  deleted: 'Event deleted',
  missing: 'This event was deleted',

  // Editor
  editEvent: 'Edit Event',
  cancel: 'Cancel',
  add: 'Add',
  done: 'Done',
  title: 'Title',
  untitled: 'New Event',
  starts: 'Starts',
  ends: 'Ends',
  startDate: 'Start date',
  startTime: 'Start time',
  endDate: 'End date',
  endTime: 'End time',
  endBeforeStart: 'Ends before it starts',
  colour: 'Calendar colour',
  colourOption: '{name} calendar',
  discard: 'Discard Changes',
  keepEditing: 'Keep Editing',
  saved: 'Event saved',
  added: 'Event added',

  // Repeat options
  repeatNever: 'Never',
  repeatDaily: 'Every Day',
  repeatWeekly: 'Every Week',
  repeatMonthly: 'Every Month',
  repeatYearly: 'Every Year',

  // Alert options
  alertNone: 'None',
  alertAtTime: 'At time of event',
  alert5: '5 minutes before',
  alert15: '15 minutes before',
  alert30: '30 minutes before',
  alert60: '1 hour before',
  alertDay: '1 day before',

  // Calendars
  calPersonal: 'Personal',
  calWork: 'Work',
  calFamily: 'Family',
  calFitness: 'Fitness',
  calHolidays: 'Holidays',

  // Search
  searchPlaceholder: 'Search',
  noResults: 'No matches',
  results: '{count} events',
  resultsOne: '{count} event',
} as const;
