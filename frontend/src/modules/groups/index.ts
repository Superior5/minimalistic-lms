export {
  createGroupsApi,
  useGroupsApi,
  type CreateGroupAcademicYearDto,
  type CreateGroupDto,
  type CreatedGroup,
  type GroupListQuery,
  type GroupStatus,
  type GroupView,
  type GroupsPage,
  type StateStatus,
  type StateView,
  type UpdateGroupAcademicYearDto,
  type UpdateGroupDto,
  type YearView,
} from './api/groupsApi'
export { groupErrorMessage } from './model/errors'
export {
  groupListQuery,
  groupQuery,
  GROUPS_PAGE_SIZE,
  parseGroupQuery,
  type GroupListFilters,
} from './model/query'
export {
  groupStatusLabels,
  groupStatusTones,
  groupStatuses,
  stateStatusLabels,
  stateStatusTones,
  yearStatusLabels,
  yearStatusTones,
  type YearStatus,
} from './model/status'
export {
  validateGroupForm,
  validateStateForm,
  type GroupFormErrors,
  type GroupFormFields,
  type GroupFormPayload,
  type StateFormErrors,
  type StateFormFields,
  type StateFormPayload,
} from './model/validation'
export { default as GroupsWorkspace } from './ui/GroupsWorkspace.vue'
