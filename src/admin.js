import './styles.css';
import { auth, db } from './firebaseConfig.js';
import { collection, getDocs, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import Swal from 'sweetalert2';

// 관리자 UID 목록 (쉼표로 구분)
const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UID || 'IBICgzSPb6XptxwioX0ZL5Nijzx1')
  .split(',')
  .map(uid => uid.trim())
  .filter(uid => uid.length > 0);

let allUsers = [];
let groupSettings = { numGroups: 4, membersPerGroup: 3 };
let groupInfo = {}; // 각 조의 추가 정보

// 관리자 권한 확인 함수 (UID 목록 또는 isAdmin 필드 확인)
async function isAdminUser(user) {
  if (!user) return false;
  
  // UID 목록에 있는지 확인
  if (ADMIN_UIDS.includes(user.uid)) {
    return true;
  }
  
  // Firestore에서 isAdmin 필드 확인
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const userData = userSnap.data();
      return userData.isAdmin === true;
    }
  } catch (error) {
    console.error('관리자 권한 확인 오류:', error);
  }
  
  return false;
}

// 관리자 권한 체크
function checkAdminAccess() {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // 로그인되지 않은 경우 로그인 화면 표시
        showLoginForm();
        resolve(false);
        return;
      }

      if (!(await isAdminUser(user))) {
        // 관리자가 아닌 경우 접근 거부
        showAccessDenied();
        resolve(false);
        return;
      }

      // 관리자인 경우
      resolve(true);
    });
  });
}

// 로그인 폼 표시
function showLoginForm() {
  document.querySelector('#app').innerHTML = `
    <div class="login-container">
      <h1>관리자 로그인</h1>
      <div class="login-card">
        <h2>로그인 필요</h2>
        <p>관리자 계정으로 로그인하세요</p>
        <button id="googleLoginBtn" class="google-login-btn">
          <svg width="18" height="18" viewBox="0 0 18 18" style="margin-right: 8px;">
            <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.965-2.184l-2.908-2.258c-.806.54-1.837.86-3.057.86-2.35 0-4.34-1.587-5.053-3.72H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
            <path fill="#FBBC05" d="M3.947 10.698c-.18-.54-.282-1.117-.282-1.698s.102-1.158.282-1.698V4.97H.957C.348 6.175 0 7.55 0 9s.348 2.825.957 4.03l2.99-2.332z"/>
            <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.97L3.947 7.302C4.66 5.167 6.65 3.58 9 3.58z"/>
          </svg>
          Google로 로그인
        </button>
      </div>
    </div>
  `;

  document.querySelector('#googleLoginBtn').addEventListener('click', async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // 로그인 후 자동으로 onAuthStateChanged가 트리거됨
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        Swal.fire({
          icon: 'error',
          title: '로그인 오류',
          text: error.message
        });
      }
    }
  });
}

// 접근 거부 화면
function showAccessDenied() {
  document.querySelector('#app').innerHTML = `
    <div class="error-container">
      <h1>접근 권한이 없습니다</h1>
      <p>이 페이지는 관리자만 접근할 수 있습니다.</p>
      <button id="logoutBtn" class="primary-btn" style="margin-top: 1rem;">로그아웃</button>
    </div>
  `;

  const logoutBtn = document.querySelector('#logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
      window.location.href = '/';
    });
  }
}

// 모든 학생 불러오기 (students 컬렉션에서)
async function loadAllUsers() {
  try {
    const studentsRef = collection(db, 'students');
    const querySnapshot = await getDocs(studentsRef);

    allUsers = [];
    querySnapshot.forEach((doc) => {
      const studentData = doc.data();
      allUsers.push({
        id: doc.id, // student code
        code: doc.id,
        name: studentData.name || '',
        projectTopic: studentData.projectTopic || '',
        progress: studentData.progress || '',
        projectUrl: studentData.projectUrl || '',
        groupId: studentData.groupId || null,
        linkedUserId: studentData.linkedUserId || null,
        createdAt: studentData.createdAt || ''
      });
    });

    // 클라이언트에서 이름순으로 정렬
    allUsers.sort((a, b) => {
      return (a.name || '').localeCompare(b.name || '', 'ko');
    });

    await loadGroupSettings();
    await loadGroupInfo();
    displayAdminPanel();
  } catch (error) {
    console.error('학생 로드 오류:', error);
    document.querySelector('#app').innerHTML = `
      <div class="error-container">
        <h1>오류가 발생했습니다</h1>
        <p>${error.message}</p>
      </div>
    `;
  }
}

// 조 설정 불러오기
async function loadGroupSettings() {
  try {
    const settingsRef = doc(db, 'settings', 'groupSettings');
    const settingsSnap = await getDoc(settingsRef);
    if (settingsSnap.exists()) {
      groupSettings = settingsSnap.data();
    }
  } catch (error) {
    console.error('설정 로드 오류:', error);
  }
}

// 조 정보 불러오기
async function loadGroupInfo() {
  try {
    const groupsRef = collection(db, 'groups');
    const groupsSnap = await getDocs(groupsRef);
    groupInfo = {};
    groupsSnap.forEach((doc) => {
      groupInfo[doc.id] = doc.data();
    });
  } catch (error) {
    console.error('조 정보 로드 오류:', error);
  }
}

function displayAdminPanel() {
  document.querySelector('#app').innerHTML = `
    <div class="admin-container">
      <h1>조 편성 관리</h1>
      
      <div class="admin-controls">
        <div class="control-group">
          <label for="numGroups">조 개수:</label>
          <input type="number" id="numGroups" min="1" value="${groupSettings.numGroups || 4}" />
        </div>
        <div class="control-group">
          <label for="membersPerGroup">조별 인원 수:</label>
          <input type="number" id="membersPerGroup" min="1" value="${groupSettings.membersPerGroup || 3}" />
        </div>
        <button id="autoAssignBtn" class="primary-btn">자동 배치</button>
        <button id="saveBtn" class="primary-btn">저장하기</button>
        <button id="studentManagementBtn" class="primary-btn">학생 정보 관리</button>
      </div>

      <div class="groups-editor">
        <div id="groupsContainer"></div>
      </div>
    </div>
    <footer class="app-footer">
      <p>Made by Hyowon Wang</p>
    </footer>
  `;

  renderGroups();
  
  document.querySelector('#autoAssignBtn').addEventListener('click', handleAutoAssign);
  document.querySelector('#saveBtn').addEventListener('click', handleSave);
  document.querySelector('#studentManagementBtn').addEventListener('click', () => {
    window.location.href = '/studentManagement.html';
  });
  document.querySelector('#numGroups').addEventListener('change', renderGroups);
  document.querySelector('#membersPerGroup').addEventListener('change', renderGroups);
}

function renderGroups() {
  const numGroups = parseInt(document.querySelector('#numGroups').value) || 1;
  const membersPerGroup = parseInt(document.querySelector('#membersPerGroup').value) || 1;
  
  // 그룹별로 사용자 분류
  const groups = {};
  const unassigned = [];

  allUsers.forEach(user => {
    if (user.groupId) {
      if (!groups[user.groupId]) {
        groups[user.groupId] = [];
      }
      groups[user.groupId].push(user);
    } else {
      unassigned.push(user);
    }
  });

  let html = '<div class="groups-grid">';

  // 기존 그룹들 표시
  Object.keys(groups).sort().forEach(groupId => {
    html += createGroupCard(groupId, groups[groupId], numGroups, membersPerGroup);
  });

  // 미배정 사용자 표시
  if (unassigned.length > 0) {
    html += createGroupCard('미배정', unassigned, numGroups, membersPerGroup);
  }

  // 새 그룹 슬롯 추가
  for (let i = 1; i <= numGroups; i++) {
    const groupId = `조 ${i}`;
    if (!groups[groupId]) {
      html += createGroupCard(groupId, [], numGroups, membersPerGroup);
    }
  }

  html += '</div>';

  document.querySelector('#groupsContainer').innerHTML = html;

  // 드래그 앤 드롭 이벤트 설정
  setupDragAndDrop();
  
  // 조 정보 편집 버튼 이벤트
  document.querySelectorAll('.edit-group-info-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const groupId = e.target.getAttribute('data-group-id');
      showGroupInfoModal(groupId);
    });
  });
  
  // 사용자 정보 보기 버튼 이벤트
  document.querySelectorAll('.info-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const userId = e.target.getAttribute('data-user-id');
      await showUserInfoModal(userId);
    });
  });
}

function createGroupCard(groupId, members, numGroups, membersPerGroup) {
  const info = groupInfo[groupId] || {};
  const isUnassigned = groupId === '미배정';
  
  let html = `
    <div class="group-editor-card" data-group-id="${groupId}">
      <div class="group-header">
        <h3>${groupId}</h3>
        <span class="member-count">${members.length}명</span>
      </div>
      ${!isUnassigned ? `
      <div class="group-info-section">
        <button class="edit-group-info-btn" data-group-id="${groupId}">
          ${info.title || info.description ? '📝 조 정보 수정' : '➕ 조 정보 추가'}
        </button>
        ${info.title ? `<div class="group-info-display"><strong>${info.title}</strong></div>` : ''}
        ${info.description ? `<div class="group-info-display">${info.description}</div>` : ''}
      </div>
      ` : ''}
      <div class="group-members ${isUnassigned ? 'unassigned-group' : ''}" data-group="${groupId}">
  `;

  members.forEach(user => {
    html += `
      <div class="draggable-member" draggable="true" data-user-id="${user.id}">
        <span class="member-name">${user.name || '이름 없음'}</span>
        <div class="member-buttons">
          <button class="info-btn" data-user-id="${user.id}" title="사용자 정보 보기">ℹ️</button>
          <button class="remove-btn" data-user-id="${user.id}">×</button>
        </div>
      </div>
    `;
  });

  html += `
      </div>
    </div>
  `;

  return html;
}

function setupDragAndDrop() {
  const members = document.querySelectorAll('.draggable-member');
  const groups = document.querySelectorAll('.group-members');

  members.forEach(member => {
    member.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', e.target.getAttribute('data-user-id'));
      e.target.classList.add('dragging');
    });

    member.addEventListener('dragend', (e) => {
      e.target.classList.remove('dragging');
    });

    // 제거 버튼 이벤트
    const removeBtn = member.querySelector('.remove-btn');
    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const userId = e.target.getAttribute('data-user-id');
        removeUserFromGroup(userId);
      });
    }
  });

  groups.forEach(group => {
    group.addEventListener('dragover', (e) => {
      e.preventDefault();
      group.classList.add('drag-over');
    });

    group.addEventListener('dragleave', () => {
      group.classList.remove('drag-over');
    });

    group.addEventListener('drop', (e) => {
      e.preventDefault();
      group.classList.remove('drag-over');
      
      const userId = e.dataTransfer.getData('text/plain');
      const targetGroup = group.getAttribute('data-group');
      moveUserToGroup(userId, targetGroup);
    });
  });
}

function moveUserToGroup(userId, targetGroup) {
  const user = allUsers.find(u => u.id === userId);
  if (user) {
    user.groupId = targetGroup === '미배정' ? null : targetGroup;
    renderGroups();
  }
}

function removeUserFromGroup(userId) {
  const user = allUsers.find(u => u.id === userId);
  if (user) {
    user.groupId = null;
    renderGroups();
  }
}

async function handleAutoAssign() {
  const numGroups = parseInt(document.querySelector('#numGroups').value) || 1;
  const membersPerGroup = parseInt(document.querySelector('#membersPerGroup').value) || 1;

  // 미배정 사용자만 가져오기
  const unassigned = allUsers.filter(u => !u.groupId || u.groupId === '미배정');
  
  // 사용자를 무작위로 섞기
  const shuffled = [...unassigned].sort(() => Math.random() - 0.5);

  // 조별로 배치
  let groupIndex = 1;
  let currentGroupCount = 0;

  shuffled.forEach((user, index) => {
    if (currentGroupCount >= membersPerGroup && groupIndex < numGroups) {
      groupIndex++;
      currentGroupCount = 0;
    }

    if (groupIndex <= numGroups) {
      user.groupId = `조 ${groupIndex}`;
      currentGroupCount++;
    } else {
      user.groupId = null; // 초과 인원은 미배정
    }
  });

  renderGroups();
}

// 조 정보 모달 표시
function showGroupInfoModal(groupId) {
  const info = groupInfo[groupId] || {};
  
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.id = 'groupInfoModal';
  modal.innerHTML = `
    <div class="modal-content">
      <span class="close">&times;</span>
      <h2>${groupId} 정보</h2>
      <div class="form-section">
        <label for="groupTitle">조 제목 (선택사항)</label>
        <input type="text" id="groupTitle" placeholder="예: 웹 개발 프로젝트" value="${info.title || ''}" />
      </div>
      <div class="form-section">
        <label for="groupDescription">조 설명 (선택사항)</label>
        <textarea id="groupDescription" rows="4" placeholder="조에 대한 설명을 입력하세요">${info.description || ''}</textarea>
      </div>
      <div class="button-group">
        <button id="saveGroupInfoBtn" class="primary-btn">저장</button>
        <button id="cancelGroupInfoBtn" class="cancel-btn">취소</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  modal.style.display = 'block';
  
  const closeBtn = modal.querySelector('.close');
  const cancelBtn = modal.querySelector('#cancelGroupInfoBtn');
  const saveBtn = modal.querySelector('#saveGroupInfoBtn');
  
  const closeModal = () => {
    modal.style.display = 'none';
    document.body.removeChild(modal);
  };
  
  closeBtn.onclick = closeModal;
  cancelBtn.onclick = closeModal;
  
  saveBtn.onclick = async () => {
    const title = document.querySelector('#groupTitle').value.trim();
    const description = document.querySelector('#groupDescription').value.trim();
    
    try {
      const groupRef = doc(db, 'groups', groupId);
      await setDoc(groupRef, {
        title: title || '',
        description: description || '',
        updatedAt: new Date().toISOString()
      }, { merge: true });
      
      groupInfo[groupId] = { title, description };
      closeModal();
      renderGroups();
    } catch (error) {
      console.error('조 정보 저장 오류:', error);
      Swal.fire({
        icon: 'error',
        title: '저장 오류',
        text: '저장 중 오류가 발생했습니다: ' + error.message
      });
    }
  };
  
  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

// 사용자 정보 모달 표시
async function showUserInfoModal(userId) {
  try {
    // userId는 student code
    const studentRef = doc(db, 'students', userId);
    const studentSnap = await getDoc(studentRef);

    if (!studentSnap.exists()) {
      Swal.fire({
        icon: 'error',
        title: '오류',
        text: '학생 정보를 찾을 수 없습니다.'
      });
      return;
    }

    const userData = studentSnap.data();
    
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'userInfoModal';
    modal.innerHTML = `
      <div class="modal-content">
        <span class="close">&times;</span>
        <h2>${userData.name || '이름 없음'}</h2>
        <div class="user-details">
          <div class="detail-item">
            <strong>이메일:</strong>
            <p>${userData.email || '입력되지 않음'}</p>
          </div>
          <div class="detail-item">
            <strong>프로젝트 주제:</strong>
            <p>${userData.projectTopic || '입력되지 않음'}</p>
          </div>
          <div class="detail-item">
            <strong>진행 상황:</strong>
            <p>${userData.progress || '입력되지 않음'}</p>
          </div>
          <div class="detail-item">
            <strong>제작한 URL:</strong>
            <p>
              ${userData.projectUrl 
                ? `<a href="${userData.projectUrl}" target="_blank">${userData.projectUrl}</a>` 
                : '입력되지 않음'}
            </p>
          </div>
          <div class="detail-item">
            <strong>소속 조:</strong>
            <p>${userData.groupId || '미배정'}</p>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    modal.style.display = 'block';
    
    const closeBtn = modal.querySelector('.close');
    const closeModal = () => {
      modal.style.display = 'none';
      document.body.removeChild(modal);
    };
    
    closeBtn.onclick = closeModal;
    
    window.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal();
      }
    });
  } catch (error) {
    console.error('사용자 정보 로드 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '로드 오류',
      text: '사용자 정보를 불러오는 중 오류가 발생했습니다.'
    });
  }
}

async function handleSave() {
  try {
    // 조 설정 저장
    const numGroups = parseInt(document.querySelector('#numGroups').value) || 1;
    const membersPerGroup = parseInt(document.querySelector('#membersPerGroup').value) || 1;
    
    const settingsRef = doc(db, 'settings', 'groupSettings');
    await setDoc(settingsRef, {
      numGroups,
      membersPerGroup,
      updatedAt: new Date().toISOString()
    });
    
    // 학생 조 배치 저장 (students 컬렉션에 저장)
    const updates = [];
    
    for (const student of allUsers) {
      // students 컬렉션에 groupId 저장
      const studentRef = doc(db, 'students', student.id);
      updates.push(
        updateDoc(studentRef, {
          groupId: student.groupId || null,
          updatedAt: new Date().toISOString()
        })
      );
      
      // linkedUserId가 있으면 users 컬렉션에도 업데이트
      if (student.linkedUserId) {
        const userRef = doc(db, 'users', student.linkedUserId);
        updates.push(
          updateDoc(userRef, {
            groupId: student.groupId || null,
            updatedAt: new Date().toISOString()
          })
        );
      }
    }

    await Promise.all(updates);
    Swal.fire({
      icon: 'success',
      title: '저장 완료',
      text: '조 편성이 저장되었습니다!',
      timer: 1500,
      showConfirmButton: false
    });
    
    // 저장 후 다시 불러오기
    groupSettings = { numGroups, membersPerGroup };
    await loadAllUsers();
  } catch (error) {
    console.error('저장 오류:', error);
    alert('저장 중 오류가 발생했습니다: ' + error.message);
  }
}

// 페이지 로드 시 관리자 권한 체크 후 사용자 불러오기
checkAdminAccess().then((isAdmin) => {
  if (isAdmin) {
    loadAllUsers();
  }
});

