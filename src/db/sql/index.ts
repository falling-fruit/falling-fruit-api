import minify from 'pg-minify'

import changesAdd from './changes/add.sql'
import changesList from './changes/list.sql'
import changesListLocation from './changes/list_location.sql'
import clustersList from './clusters/list.sql'
import importsList from './imports/list.sql'
import importsShow from './imports/show.sql'
import locationListsAddList from './locationLists/addList.sql'
import locationListsAddLocationToList from './locationLists/addLocationToList.sql'
import locationListsDeleteList from './locationLists/deleteList.sql'
import locationListsDropLocationFromList from './locationLists/dropLocationFromList.sql'
import locationListsEditList from './locationLists/editList.sql'
import locationListsListUserLists from './locationLists/listUserLists.sql'
import locationListsListUserListsWithLocations from './locationLists/listUserListsWithLocations.sql'
import locationListsShowList from './locationLists/showList.sql'
import locationListsShowListWithLocations from './locationLists/showListWithLocations.sql'
import locationsAdd from './locations/add.sql'
import locationsCount from './locations/count.sql'
import locationsEdit from './locations/edit.sql'
import locationsList from './locations/list.sql'
import locationsListname from './locations/listname.sql'
import locationsListphoto from './locations/listphoto.sql'
import locationsShow from './locations/show.sql'
import photosAdd from './photos/add.sql'
import photosDelete from './photos/delete.sql'
import photosLink from './photos/link.sql'
import photosList from './photos/list.sql'
import photosListByIds from './photos/list_by_ids.sql'
import photosUnlink from './photos/unlink.sql'
import reportsAdd from './reports/add.sql'
import reportsListByIds from './reports/listByIds.sql'
import reportsListOpen from './reports/listOpen.sql'
import reportsListResolved from './reports/listResolved.sql'
import reportsPhotoLocationId from './reports/photoLocationId.sql'
import reportsResolveMany from './reports/resolveMany.sql'
import reportsReviewLocationIds from './reports/reviewLocationIds.sql'
import reviewsAdd from './reviews/add.sql'
import reviewsDeleteMany from './reviews/deleteMany.sql'
import reviewsEdit from './reviews/edit.sql'
import reviewsList from './reviews/list.sql'
import reviewsShow from './reviews/show.sql'
import tilesGet from './tiles/get.sql'
import tilesShow from './tiles/show.sql'
import typesAdd from './types/add.sql'
import typesCount from './types/count.sql'
import typesCountClusters from './types/count_clusters.sql'
import typesEdit from './types/edit.sql'
import typesList from './types/list.sql'
import typesMerge from './types/merge.sql'
import typesShow from './types/show.sql'
import usersAdd from './users/add.sql'
import usersConfirm from './users/confirm.sql'
import usersEdit from './users/edit.sql'
import usersEditPassword from './users/edit_password.sql'
import usersSetPassword from './users/set_password.sql'
import usersShow from './users/show.sql'
import usersShowPublic from './users/show_public.sql'
import usersSubscribe from './users/subscribe.sql'
import usersUnsubscribe from './users/unsubscribe.sql'

const queries: Record<string, Record<string, string>> = {
  changes: { add: changesAdd, list: changesList, listLocation: changesListLocation },
  clusters: { list: clustersList },
  imports: { list: importsList, show: importsShow },
  locationLists: {
    addList: locationListsAddList,
    addLocationToList: locationListsAddLocationToList,
    deleteList: locationListsDeleteList,
    dropLocationFromList: locationListsDropLocationFromList,
    editList: locationListsEditList,
    listUserLists: locationListsListUserLists,
    listUserListsWithLocations: locationListsListUserListsWithLocations,
    showList: locationListsShowList,
    showListWithLocations: locationListsShowListWithLocations,
  },
  locations: {
    add: locationsAdd,
    count: locationsCount,
    edit: locationsEdit,
    list: locationsList,
    listname: locationsListname,
    listphoto: locationsListphoto,
    show: locationsShow,
  },
  photos: {
    add: photosAdd,
    delete: photosDelete,
    link: photosLink,
    list: photosList,
    listByIds: photosListByIds,
    unlink: photosUnlink,
  },
  reports: {
    add: reportsAdd,
    listByIds: reportsListByIds,
    listOpen: reportsListOpen,
    listResolved: reportsListResolved,
    photoLocationId: reportsPhotoLocationId,
    resolveMany: reportsResolveMany,
    reviewLocationIds: reportsReviewLocationIds,
  },
  reviews: {
    add: reviewsAdd,
    deleteMany: reviewsDeleteMany,
    edit: reviewsEdit,
    list: reviewsList,
    show: reviewsShow,
  },
  tiles: { get: tilesGet, show: tilesShow },
  types: {
    add: typesAdd,
    count: typesCount,
    countClusters: typesCountClusters,
    edit: typesEdit,
    list: typesList,
    merge: typesMerge,
    show: typesShow,
  },
  users: {
    add: usersAdd,
    confirm: usersConfirm,
    edit: usersEdit,
    editPassword: usersEditPassword,
    setPassword: usersSetPassword,
    show: usersShow,
    showPublic: usersShowPublic,
    subscribe: usersSubscribe,
    unsubscribe: usersUnsubscribe,
  },
}

const sql: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(queries).map(([name, set]) => [
    name,
    Object.fromEntries(Object.entries(set).map(([key, query]) => [key, minify(query)])),
  ]),
)

export default sql
