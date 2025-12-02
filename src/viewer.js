import './styles.css';
import { db } from './firebaseConfig.js';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import Swal from 'sweetalert2';

// 조 편성 결과 표시
async function loadGroups() {
  try {
    const usersRef = collection(db, 'users');
    // 복합 인덱스가 필요 없도록 단순 쿼리 사용
    const querySnapshot = await getDocs(usersRef);

    const groups = {};
    
    querySnapshot.forEach((doc) => {
      const userData = doc.data();
      const groupId = userData.groupId || '미배정';
      
      if (!groups[groupId]) {
        groups[groupId] = [];
      }
      
      groups[groupId].push({
        id: doc.id,
        ...userData
      });
    });

    // 각 그룹 내에서 이름순으로 정렬
    Object.keys(groups).forEach(groupId => {
      groups[groupId].sort((a, b) => {
        return (a.name || '').localeCompare(b.name || '', 'ko');
      });
    });

    displayGroups(groups);
  } catch (error) {
    console.error('데이터 로드 오류:', error);
    document.querySelector('#app').innerHTML = `
      <div class="error-container">
        <h1>오류가 발생했습니다</h1>
        <p>${error.message}</p>
      </div>
    `;
  }
}

function displayGroups(groups) {
  const groupKeys = Object.keys(groups).sort((a, b) => {
    if (a === '미배정') return 1;
    if (b === '미배정') return -1;
    return a.localeCompare(b, 'ko', { numeric: true });
  });

  let html = `
    <div class="viewer-container">
      <h1>조 편성 결과</h1>
      <div class="groups-grid">
  `;

  groupKeys.forEach(groupId => {
    html += `
      <div class="group-card">
        <h2>${groupId}</h2>
        <div class="members-list">
    `;

    groups[groupId].forEach(user => {
      html += `
        <div class="member-item" data-user-id="${user.id}">
          <span class="member-name">${user.name || '이름 없음'}</span>
        </div>
      `;
    });

    html += `
        </div>
      </div>
    `;
  });

  html += `
      </div>
    </div>
    <div id="userModal" class="modal">
      <div class="modal-content">
        <span class="close">&times;</span>
        <div id="modalBody"></div>
      </div>
    </div>
    <footer class="app-footer">
      <p>Made by Hyowon Wang</p>
    </footer>
  `;

  document.querySelector('#app').innerHTML = html;

  // 모달 이벤트 리스너
  const modal = document.querySelector('#userModal');
  const closeBtn = document.querySelector('.close');
  
  closeBtn.addEventListener('click', () => {
    modal.style.display = 'none';
  });

  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });

  // 사용자 이름 클릭 이벤트
  document.querySelectorAll('.member-item').forEach(item => {
    item.addEventListener('click', async () => {
      const userId = item.getAttribute('data-user-id');
      await showUserDetails(userId);
    });
  });
}

async function showUserDetails(userId) {
  try {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const userData = userSnap.data();
      
      document.querySelector('#modalBody').innerHTML = `
        <h2>${userData.name || '이름 없음'}</h2>
        <div class="user-details">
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
      `;

      document.querySelector('#userModal').style.display = 'block';
    }
  } catch (error) {
    console.error('사용자 정보 로드 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '로드 오류',
      text: '사용자 정보를 불러오는 중 오류가 발생했습니다.'
    });
  }
}

// 페이지 로드 시 데이터 불러오기
loadGroups();

